---
layout: homepage
# jekyll-seo-tag joins these with " | " for the social-card title. One string
# with a "|" in it would be read as a Markdown table and lose the separator.
title: "Suil Hwang"
title_category: "Hanyang University"
news_publication: pub-pg2026
---

<section aria-labelledby="about-me">
<h2 id="about-me">About me</h2>

<p>
  I am a PhD student in the Department of Computer Science and Engineering at
  <a href="{{ site.affiliation_link | escape }}" target="_blank" rel="noopener noreferrer">{{ site.affiliation | escape }}</a>
  and a member of the
  <a href="{{ site.lab_link | escape }}" target="_blank" rel="noopener noreferrer">{{ site.lab_name | escape }}</a>,
  advised by
  <a href="https://3dglab.github.io/people/professor/" target="_blank" rel="noopener noreferrer">Prof.&nbsp;Q&nbsp;Youn&nbsp;Hong</a>.
</p>

<p>
  My research interests center on <strong>Computer Graphics</strong> and
  <strong>Geometry Processing</strong>. I previously received dual
  B.S. degrees in Applied Physics and Computer Science from Hanyang University ERICA.
</p>
</section>

<section aria-labelledby="news">
<h2 id="news">News</h2>

{% assign news_pub = site.data.publications.main | where: "id", page.news_publication | first %}
<ul class="timeline-list" role="list">
  <li class="timeline-item">
    <span class="timeline-date">Sep 2026</span>
    <span class="timeline-detail">
      Our paper <a href="#{{ page.news_publication | escape }}">&ldquo;{{ news_pub.title | escape }}&rdquo;</a>
      has been accepted to <em>{{ news_pub.venue_short | default: news_pub.venue | escape }}</em>{% if news_pub.venue_track %} ({{ news_pub.venue_track | escape }}){% endif %}
    </span>
  </li>
  <li class="timeline-item">
    <span class="timeline-date">Mar 2025</span>
    <span class="timeline-detail">
      Joined the <a href="{{ site.lab_link | escape }}" target="_blank" rel="noopener noreferrer">{{ site.lab_name | escape }}</a>
      at Hanyang University
    </span>
  </li>
</ul>
</section>

{% include publications.html %}

<section aria-labelledby="education">
<h2 id="education">Education</h2>

<ul class="timeline-list" role="list">
  <li class="timeline-item">
    <span class="timeline-date">Mar 2025 – Present</span>
    <span class="timeline-detail">
      <strong>PhD Student in Computer Science and Engineering</strong><br />
      Hanyang University<br />
      <span class="timeline-sub">Advisor: <a href="https://3dglab.github.io/people/professor/" target="_blank" rel="noopener noreferrer">Prof.&nbsp;Q&nbsp;Youn&nbsp;Hong</a></span>
    </span>
  </li>
  <li class="timeline-item">
    <span class="timeline-date">Mar 2021 – Feb 2025</span>
    <span class="timeline-detail">
      <strong>B.S. in Applied Physics &amp; Computer Science (Double Major)</strong><br />
      Hanyang University ERICA
    </span>
  </li>
</ul>
</section>
