# frozen_string_literal: true

# Check the files that will be uploaded, using the HTML parser bundled with Jekyll.
require "cgi/escape"
require "digest"
require "json"
require "kramdown"
require "yaml"

def elements(node)
  [node] + node.children.flat_map { |child| elements(child) }
end

def check_figure(card, paper)
  id = paper.fetch("id")
  nodes = elements(card)
  figure = nodes.find { |n| n.attr.key?("data-sqs-figure") }
  return unless paper["figure_data"] || figure

  abort "#{id}: unresolved figure_data #{paper['figure_data'].inspect}" unless figure && paper["figure_data"]
  abort "#{id}: missing static teaser" unless nodes.any? { |n| n.attr["class"] == "pub-teaser" }
  %w[yaw pitch].each do |angle|
    value = figure.attr["data-sqs-#{angle}"]
    abort "#{id}: invalid #{angle}" unless Float(value, exception: false)&.finite?
  end

  script = nodes.find { |n| n.attr["class"] == "sqs-data" }
  abort "#{id}: missing embedded figure" unless script
  data = JSON.parse(script.children.first.value)
  %w[dual primal].each do |name|
    graph = data.fetch(name)
    vertices = graph.fetch("vertices")
    edges = graph.fetch("edges")
    unless [vertices, edges].all? { |list| list.is_a?(Array) && !list.empty? }
      abort "#{id}: missing #{name} vertices or edges"
    end
    vertices.each_with_index do |v, i|
      valid = v.is_a?(Array) && v.size == 3 && v.all? { |x| x.is_a?(Numeric) && x.finite? }
      abort "#{id}: invalid #{name} vertex #{i}" unless valid && (Math.sqrt(v.sum { |x| x * x }) - 1).abs <= 1e-3
    end
    edges.each do |i, j|
      next if i != j && [i, j].all? { |v| v.is_a?(Integer) && v.between?(0, vertices.size - 1) }

      abort "#{id}: invalid #{name} edge #{[i, j].inspect}"
    end
  end
end

dest = File.expand_path(ARGV.fetch(0, "_site/production"))
html = File.read(File.join(dest, "index.html"), encoding: "UTF-8")
nodes = elements(Kramdown::Document.new(html, input: "html").root)
attrs = nodes.map(&:attr)
ids = attrs.filter_map { |a| a["id"] }
ids.tally.each { |id, count| abort "Empty or duplicate id: #{id.inspect}" if id.empty? || count > 1 }

styles = attrs.select { |a| a["rel"] == "stylesheet" }.map { |a| a.fetch("href").split("?").first }
abort "Missing main stylesheet" unless styles.include?("/assets/css/main.css")
modules = attrs.select { |a| a["type"] == "module" && a["src"] }.map { |a| a["src"].split("?").first }
if attrs.any? { |a| a["command"] == "--copy" }
  abort "Missing copy module" unless modules.include?("/assets/js/copy.js")
end
if attrs.any? { |a| a.key?("data-sqs-figure") }
  abort "Missing figure module" unless modules.include?("/assets/js/sqs-figure.js")
end

urls = attrs.flat_map do |a|
  sources = a["srcset"].to_s.split(",").map { |s| s.split.first }
  [a["href"], a["src"], *sources].compact
end
urls.uniq.each do |url|
  abort "Empty link or asset URL" if url.empty?
  next if url.match?(%r{\A(?:[a-z][a-z\d+.-]*:|//)}i)

  path, fragment = url.split("#", 2)
  if path.empty? || path == "/"
    abort "Missing anchor: #{url}" if fragment && !ids.include?(fragment)
    next
  end
  path, query = path.split("?", 2)
  file = File.join(dest, path)
  abort "Missing local file: #{url}" unless File.file?(file)
  next unless path.end_with?(".css", ".js")

  abort "Stale asset version: #{url}" unless query == "v=#{Digest::SHA256.file(file).hexdigest[0, 12]}"
end

metadata = nodes.filter_map do |node|
  JSON.parse(node.children.first.value) if node.attr["type"] == "application/ld+json"
end.to_h { |item| [item.fetch("@type"), item] }
profile = metadata.fetch("ProfilePage")
links = attrs.filter_map { |a| CGI.unescapeHTML(a["href"]) if a["rel"].to_s.split.include?("me") }
[metadata.fetch("WebSite"), profile.fetch("mainEntity")].each do |entry|
  abort "Profile links and JSON-LD disagree" unless links.sort == entry.fetch("sameAs").sort
end

publications = File.join(__dir__, "../_data/publications.yml")
papers = YAML.safe_load_file(publications, aliases: true).fetch("main")
cards = nodes.select { |n| n.attr["class"] == "pub-item" }
articles = profile.fetch("hasPart")
abort "Publication counts disagree" unless cards.size == papers.size && articles.size == papers.size
papers.zip(cards, articles).each do |paper, card, article|
  id = paper.fetch("id")
  abort "Missing publication: #{id}" unless card.attr["id"] == id
  names = paper.fetch("authors").map { |a| a.fetch("name") }
  abort "#{id}: author mismatch" unless names == article.fetch("author").map { |a| a.fetch("name") }
  abort "#{id}: title mismatch" unless paper.fetch("title") == article.fetch("headline")
  abort "#{id}: DOI mismatch" unless paper["doi"] == article["sameAs"]
  check_figure(card, paper)
end
puts "Checked #{ids.size} IDs, local assets, profile links and #{papers.size} publication(s)."
