# frozen_string_literal: true

require "digest"

# Wait for Sass conversion so changes in imported partials also change the URL.
Jekyll::Hooks.register :site, :post_render do |site|
  # Incremental previews may skip rendering either the stylesheet or the page.
  next if site.incremental?

  versions = {}
  site.pages.each do |page|
    next unless page.url.end_with?(".css")

    versions[page.url] = Digest::SHA256.hexdigest(page.output)[0, 12]
  end
  site.static_files.each do |file|
    next unless file.url.end_with?(".js")

    versions[file.url] = Digest::SHA256.file(file.path).hexdigest[0, 12]
  end

  site.pages.each do |page|
    next unless page.data["layout"] == "homepage"

    versions.each do |path, version|
      url = File.join(site.config["baseurl"].to_s, path)
      attr = path.end_with?(".css") ? "href" : "src"
      page.output.gsub!(%(#{attr}="#{url}"), %(#{attr}="#{url}?v=#{version}"))
    end
  end
end
