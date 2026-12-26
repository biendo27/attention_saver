# Print a family only if removing one exact version substitution makes the
# entire dependency graph identical (including peer edges and settings).
require 'json'
require 'yaml'

def eligible(condition)
  exit 0 unless condition
end

def read_pair(root)
  [JSON.parse(File.read(File.join(root, 'package.json'))),
   File.read(File.join(root, 'pnpm-lock.yaml')).split(/^---\s*$/).reject { |part| part.strip.empty? }.map { |part| YAML.safe_load(part) }]
end

before, old_lock = read_pair(ARGV.fetch(0))
after, new_lock = read_pair('.')
eligible(old_lock.length == 2 && new_lock.length == 2 && old_lock.shift == new_lock.shift)
old_lock, = old_lock
new_lock, = new_lock
families = {
  'lucide-react' => 'ui', '@fontsource-variable/inter' => 'ui',
  'prettier' => 'tools', '@types/chrome' => 'tools', '@types/node' => 'tools',
  '@types/react' => 'tools', '@types/react-dom' => 'tools'
}
families.each do |name, family|
  group = after.fetch('dependencies').key?(name) ? 'dependencies' : 'devDependencies'
  old = before.fetch(group)[name]
  fresh = after.fetch(group)[name]
  next if old == fresh
  eligible([old, fresh].all? { |v| v.to_s.match?(/\A\d+\.\d+\.\d+\z/) })
  eligible(old.split('.').first == fresh.split('.').first && Gem::Version.new(fresh) > Gem::Version.new(old))
  after[group][name] = old
  eligible(before == after)
  [old_lock, new_lock].zip([old, fresh]).each do |lock, version|
    entry = lock.fetch('importers').fetch('.').fetch(group).delete(name)
    eligible(entry.delete('specifier') == version)
    resolved = entry.delete('version')
    eligible(entry.empty? && resolved.split('(').first == version)
    snapshot = lock.fetch('snapshots').delete("#{name}@#{resolved}")
    eligible(snapshot)
    lock['compared_snapshot'] = [resolved.delete_prefix(version), snapshot]
    package = lock.fetch('packages').delete("#{name}@#{version}")
    eligible(package)
    resolution = package.delete('resolution')
    eligible(resolution.keys == ['integrity'] && resolution['integrity'].match?(/\Asha512-[A-Za-z0-9+\/=]+\z/))
    lock['compared_package'] = package
  end
  eligible(old_lock == new_lock)
  installed = JSON.parse(File.read(File.join('node_modules', name, 'package.json')))
  eligible(installed['version'] == fresh)
  eligible((installed.fetch('scripts', {}).keys & %w[preinstall install postinstall prepare]).empty?)
  puts family
  exit
end
