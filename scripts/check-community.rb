# Check repository-local Markdown links without contacting external sites.
require 'yaml'

files = %w[README.md AGENTS.md] + Dir['docs/**/*.md']
files.each do |file|
  File.read(file).scan(/\]\(([^)\s]+)\)/).flatten.each do |link|
    next if link.match?(/\A[a-z]+:/i)
    path, anchor = link.split('#', 2)
    target = path.empty? ? file : File.expand_path(path, File.dirname(file))
    abort "#{file}: broken link #{link}" unless File.exist?(target)
    next unless anchor && target.end_with?('.md')
    headings = File.readlines(target).grep(/^#+ /).map do |line|
      line.sub(/^#+ /, '').strip.downcase.gsub(/[^\p{L}\p{N}_ -]/, '').tr(' ', '-')
    end
    abort "#{file}: missing heading #{link}" unless headings.include?(anchor)
  end
end

%w[.github/release.yml .github/dependabot.yml].each do |file|
  next unless File.exist?(file)
  config = YAML.safe_load(File.read(file))
  if file.end_with?('release.yml')
    config.fetch('changelog').fetch('categories').each { |category| category.fetch_values('title', 'labels') }
  else
    config.fetch('updates').each { |update| update.fetch_values('package-ecosystem', 'schedule') }
  end
end

Dir['.github/ISSUE_TEMPLATE/*.yml'].each do |file|
  form = YAML.safe_load(File.read(file))
  if File.basename(file) == 'config.yml'
    form.fetch('contact_links', []).each { |link| link.fetch_values('name', 'url', 'about') }
    next
  end
  form.fetch_values('name', 'description')
  fields = form.fetch('body').reject { |field| field.fetch('type') == 'markdown' }
  ids = fields.map { |field| field.fetch('id') }
  abort "#{file}: missing or duplicate fields" if ids.empty? || ids.uniq != ids
  fields.each { |field| field.fetch('attributes').fetch('label') }
end
