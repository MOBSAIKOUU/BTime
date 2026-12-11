const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const pages = ['index.html', 'guide.html'];
const sharedFiles = ['manifest.webmanifest', 'robots.txt', 'sitemap.xml'];
const sharedAssetDirectories = ['assets/icons', 'assets/Images', 'assets/vendor'];
const appDirectories = ['assets/css', 'assets/js'];

function filesIn(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? filesIn(file) : [file];
  });
}

function buildStaticSite(sourceRoot, outputRoot) {
  const workerSource = fs.readFileSync(path.join(sourceRoot, 'sw.js'), 'utf8');
  const deploymentFiles = [...pages, ...sharedFiles, 'sw.js']
    .map((file) => path.join(sourceRoot, file));
  for (const directory of [...sharedAssetDirectories, ...appDirectories]) {
    deploymentFiles.push(...filesIn(path.join(sourceRoot, directory)));
  }
  const digest = createHash('sha256');
  digest.update(fs.readFileSync(__filename));
  for (const file of deploymentFiles.sort()) {
    const contents = fs.readFileSync(file);
    const relativePath = path.relative(sourceRoot, file).split(path.sep).join('/');
    digest.update(`${relativePath}\0${contents.length}\0`);
    digest.update(contents);
  }
  const version = digest.digest('hex').slice(0, 20);
  const releasePath = `assets/releases/${version}`;
  const releaseDirectory = path.join(outputRoot, releasePath);
  fs.mkdirSync(releaseDirectory, { recursive: true });

  for (const file of sharedFiles) {
    fs.copyFileSync(path.join(sourceRoot, file), path.join(outputRoot, file));
  }
  for (const directory of sharedAssetDirectories) {
    fs.cpSync(path.join(sourceRoot, directory), path.join(outputRoot, directory), { recursive: true });
  }
  fs.cpSync(path.join(sourceRoot, 'license'), path.join(outputRoot, 'license'), { recursive: true });
  fs.copyFileSync(path.join(sourceRoot, 'LICENSE.md'), path.join(outputRoot, 'LICENSE.md'));
  const entriesFile = path.join(outputRoot, 'assets/vendor/entries.json');
  fs.writeFileSync(entriesFile, fs.readFileSync(entriesFile, 'utf8')
    .replaceAll('/assets/js/', `/${releasePath}/js/`));
  for (const directory of appDirectories) {
    fs.cpSync(path.join(sourceRoot, directory), path.join(releaseDirectory, path.basename(directory)), { recursive: true });
  }
  fs.copyFileSync(path.join(sourceRoot, 'assets/vendor/inventory.json'), path.join(releaseDirectory, 'inventory.json'));

  for (const page of pages) {
    const html = fs.readFileSync(path.join(sourceRoot, page), 'utf8')
      .replaceAll('/assets/css/', `/${releasePath}/css/`)
      .replaceAll('/assets/js/', `/${releasePath}/js/`);
    fs.writeFileSync(path.join(outputRoot, page), html);
    fs.writeFileSync(path.join(releaseDirectory, page), html);
  }

  const worker = workerSource
    .replace(/const CACHE_VERSION = "[^"]+";/, `const CACHE_VERSION = "${version}";`)
    .replace('const RELEASE_ASSET_ROOT = "/assets";', `const RELEASE_ASSET_ROOT = "/${releasePath}";`);
  if (!worker.includes(`const RELEASE_ASSET_ROOT = "/${releasePath}";`) ||
      !worker.includes(`const CACHE_VERSION = "${version}";`)) {
    throw new Error('Service worker release configuration is missing');
  }
  fs.writeFileSync(path.join(outputRoot, 'sw.js'), worker);
  return version;
}

if (require.main === module) {
  const sourceRoot = path.resolve(__dirname, '..');
  const version = buildStaticSite(sourceRoot, path.join(sourceRoot, 'dist'));
  console.log(`Built BTime release ${version} in dist`);
}

module.exports = { buildStaticSite };
