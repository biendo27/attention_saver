# Print a family only if removing allowed version substitutions makes the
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
after, new_lock = read_pair(ARGV[1] || '.')
changes = []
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
  eligible(!old_lock.key?("compared_#{name}") && !new_lock.key?("compared_#{name}"))
  [old_lock, new_lock].zip([old, fresh]).each do |lock, version|
    entry = lock.fetch('importers').fetch('.').fetch(group).delete(name)
    eligible(entry.delete('specifier') == version)
    resolved = entry.delete('version')
    eligible(entry.empty? && resolved.split('(').first == version)
    snapshot = lock.fetch('snapshots').delete("#{name}@#{resolved}")
    eligible(snapshot)
    suffix = resolved.delete_prefix(version)
    package = lock.fetch('packages').delete("#{name}@#{version}")
    eligible(package)
    resolution = package.delete('resolution')
    eligible(resolution.keys == ['integrity'] && resolution['integrity'].match?(/\Asha512-[A-Za-z0-9+\/=]+\z/))
    lock["compared_#{name}"] = [suffix, snapshot, package]
    changes << [name, fresh, resolution['integrity'], family] if version == fresh
  end
end
eligible(before == after && old_lock == new_lock && !changes.empty?)
eligible(changes.map(&:last).uniq.length == 1)
if ARGV[1]
  # Trusted merge policy compares registry metadata without installing PR code.
  puts JSON.generate(changes)
else
  eligible(changes.length == 1)
  name, fresh, _, family = changes.first
  installed = JSON.parse(File.read(File.join('node_modules', name, 'package.json')))
  eligible(installed['version'] == fresh)
  eligible((installed.fetch('scripts', {}).keys & %w[preinstall install postinstall prepare]).empty?)
  puts family
  exit
end
