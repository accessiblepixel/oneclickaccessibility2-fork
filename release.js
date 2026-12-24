#!/usr/bin/env node
/**
 * Release pipeline for One Click Accessibility 2 Fork.
 *
 * Usage:
 *   node release.js check [--tag v2.3.0]
 *   node release.js render
 *   node release.js bundle
 *
 * Only Node.js built-ins are used (fs, path, child_process). No npm dependencies.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = __dirname;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fail(message) {
	console.error('✗ ' + message);
	process.exit(1);
}

function parseArgs(argv) {
	const options = { step: null, tag: null, dryRun: false };

	for (let i = 0; i < argv.length; i++) {
		if (argv[i] === '--tag') {
			const value = argv[++i];
			if (value === undefined) {
				fail('--tag requires a value, e.g. --tag v2.3.0');
			}
			options.tag = value;
		} else if (argv[i] === '--dry-run') {
			options.dryRun = true;
		} else if (options.step === null) {
			options.step = argv[i];
		}
	}

	return options;
}

function readFile(name) {
	return fs.readFileSync(path.join(ROOT, name), 'utf8');
}

// ---------------------------------------------------------------------------
// Version readers
// ---------------------------------------------------------------------------

function getHeaderVersion() {
	const src = readFile('pojo-accessibility.php');
	const match = src.match(/^\s*\*\s*Version:\s*(\S+)/m);
	if (!match) {
		fail('Could not find a "Version:" header in pojo-accessibility.php');
	}
	return match[1];
}

function getTopChangelogVersion() {
	const src = readFile('CHANGELOG.md');
	const heading = src.search(/^##\s+Changelog\s*$/m);
	if (heading === -1) {
		fail('Could not find the "## Changelog" heading in CHANGELOG.md');
	}

	const match = src.slice(heading).match(/^####\s+(\S+)/m);
	if (!match) {
		fail('Could not find a changelog entry ("#### X.Y.Z - date") in CHANGELOG.md');
	}
	return match[1];
}

function assertFullyNumeric(version, source) {
	if (!/^\d+(\.\d+)*$/.test(version)) {
		fail(`Version "${version}" from ${source} contains a non-numeric segment (placeholder?)`);
	}
}

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

function validate(options) {
	const headerVersion = getHeaderVersion();
	const changelogVersion = getTopChangelogVersion();

	// Reject placeholders like "2.3.x" before comparing.
	assertFullyNumeric(headerVersion, 'pojo-accessibility.php');
	assertFullyNumeric(changelogVersion, 'CHANGELOG.md');

	if (changelogVersion !== headerVersion) {
		fail(
			`Version mismatch: pojo-accessibility.php says ${headerVersion} ` +
			`but the top CHANGELOG.md entry says ${changelogVersion}`
		);
	}

	if (options.tag) {
		const tagVersion = options.tag.replace(/^v/i, '');
		if (tagVersion !== headerVersion) {
			fail(
				`Version mismatch: tag "${options.tag}" resolves to ${tagVersion}, ` +
				`but the plugin header says ${headerVersion}`
			);
		}
	}

	return headerVersion;
}

function check(options) {
	const headerVersion = validate(options);
	console.log('✓ check passed: version ' + headerVersion);
}

// ---------------------------------------------------------------------------
// Render helpers
// ---------------------------------------------------------------------------

function stripMarkdownLinks(text) {
	return text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

function parseChangelogEntries() {
	const src = readFile('CHANGELOG.md');
	const lines = src.split('\n');

	const entries = [];
	let current = null;

	for (const line of lines) {
		const heading = line.match(/^####\s+(\S+)\s+-\s+(.+)$/);
		if (heading) {
			current = { version: heading[1], date: heading[2].trim(), bullets: [] };
			entries.push(current);
			continue;
		}

		if (current && /^\*\s/.test(line)) {
			current.bullets.push(stripMarkdownLinks(line));
		}
	}

	if (entries.length === 0) {
		fail('Could not find any changelog entries ("#### X.Y.Z - date") in CHANGELOG.md');
	}

	return entries;
}

function renderChangelogSection(entries) {
	const blocks = entries.map(entry => {
		const lines = ['= ' + entry.version + ' - ' + entry.date + ' =', ''];
		for (const bullet of entry.bullets) {
			lines.push(bullet);
		}
		lines.push('');
		return lines.join('\n');
	});
	return blocks.join('\n');
}

function transformReadme(readme, version) {
	const heading = readme.search(/^== Changelog ==\s*$/m);
	if (heading === -1) {
		fail('Could not find the "== Changelog ==" heading in readme.txt');
	}

	const headingEnd = readme.indexOf('\n', heading);
	if (headingEnd === -1) {
		fail('Could not find a newline after the "== Changelog ==" heading in readme.txt');
	}

	// Find the next == heading after the changelog heading (or EOF if none).
	const rest = readme.slice(headingEnd + 1);
	const nextHeadingOffset = rest.search(/^==\s+/m);
	const sectionEnd = nextHeadingOffset === -1
		? readme.length
		: headingEnd + 1 + nextHeadingOffset;

	const section = renderChangelogSection(parseChangelogEntries());
	let output = readme.slice(0, headingEnd + 1) + section + '\n' + readme.slice(sectionEnd);

	// Update the "Stable tag:" header line to the resolved version.
	output = output.replace(/^Stable tag:\s*.+$/m, 'Stable tag: ' + version);

	return output;
}

function render(options) {
	const headerVersion = validate(options);

	const output = transformReadme(readFile('readme.txt'), headerVersion);

	if (options.dryRun) {
		process.stdout.write(output);
		return;
	}

	fs.writeFileSync(path.join(ROOT, 'readme.txt'), output, 'utf8');
	console.log('✓ Rendered readme.txt with version ' + headerVersion);
}

// ---------------------------------------------------------------------------
// Bundle helpers
// ---------------------------------------------------------------------------

function walkDir(relativeDir, files) {
	const fullDir = path.join(ROOT, relativeDir);
	if (!fs.existsSync(fullDir) || !fs.statSync(fullDir).isDirectory()) {
		return;
	}

	for (const entry of fs.readdirSync(fullDir)) {
		const fullSrc = path.join(fullDir, entry);
		const stats = fs.statSync(fullSrc);

		if (stats.isDirectory()) {
			walkDir(path.join(relativeDir, entry), files);
		} else if (stats.isFile()) {
			files.push({
				src: path.join(relativeDir, entry),
				dest: path.join(relativeDir, entry),
			});
		}
	}
}

function collectBundleFiles() {
	const files = [];

	// Root plugin file.
	files.push({
		src: 'pojo-accessibility.php',
		dest: 'pojo-accessibility.php',
	});

	// Entire directories.
	walkDir('includes', files);
	walkDir('modules', files);
	walkDir('assets/fonts', files);

	// Selective asset JS files.
	const jsDir = path.join(ROOT, 'assets', 'js');
	if (fs.existsSync(jsDir) && fs.statSync(jsDir).isDirectory()) {
		for (const name of fs.readdirSync(jsDir)) {
			const full = path.join(jsDir, name);
			if (!fs.statSync(full).isFile()) {
				continue;
			}
			if (/\.min\.js$/.test(name) ||
				name === 'skip-link-focus-fix.js' ||
				name === 'oneclickaccessibility.dev.js') {
				files.push({
					src: path.join('assets', 'js', name),
					dest: path.join('assets', 'js', name),
				});
			}
		}
	}

	// Selective asset CSS files.
	const cssDir = path.join(ROOT, 'assets', 'css');
	if (fs.existsSync(cssDir) && fs.statSync(cssDir).isDirectory()) {
		for (const name of fs.readdirSync(cssDir)) {
			const full = path.join(cssDir, name);
			if (!fs.statSync(full).isFile()) {
				continue;
			}
			if (/\.min\.css$/.test(name) || name === 'oneclickaccessibility.dev.css') {
				files.push({
					src: path.join('assets', 'css', name),
					dest: path.join('assets', 'css', name),
				});
			}
		}
	}

	// Additional root files.
	files.push({
		src: 'readme.txt',
		dest: 'readme.txt',
	});
	files.push({
		src: 'CHANGELOG.md',
		dest: 'CHANGELOG.md',
	});

	return files;
}

function copyIntoStaging(pluginDir, files) {
	for (const file of files) {
		const destPath = path.join(pluginDir, file.dest);
		fs.mkdirSync(path.dirname(destPath), { recursive: true });
		fs.copyFileSync(path.join(ROOT, file.src), destPath);
	}
}

function isAllowedEntry(entry) {
	let rel = entry.replace(/^oneclickaccessibility\//, '');
	if (rel === '') {
		return true;
	}

	const isDir = rel.endsWith('/');
	if (isDir) {
		rel = rel.slice(0, -1);
	}

	// Intermediate container directories that only hold whitelisted items.
	if (isDir && (rel === 'assets' || rel === 'assets/css' || rel === 'assets/js')) {
		return true;
	}

	// Root files.
	if (!isDir && (rel === 'pojo-accessibility.php' || rel === 'readme.txt' || rel === 'CHANGELOG.md')) {
		return true;
	}

	// Entire allowed directories (the directory entry itself and everything under it).
	if (isDir && (rel === 'includes' || rel === 'modules' || rel === 'assets/fonts')) {
		return true;
	}
	if (rel.startsWith('includes/') || rel.startsWith('modules/') || rel.startsWith('assets/fonts/')) {
		return true;
	}

	// JS whitelist.
	if (rel === 'assets/js/skip-link-focus-fix.js' ||
		rel === 'assets/js/oneclickaccessibility.dev.js' ||
		/^assets\/js\/.*\.min\.js$/.test(rel)) {
		return true;
	}

	// CSS whitelist.
	if (rel === 'assets/css/oneclickaccessibility.dev.css' ||
		/^assets\/css\/.*\.min\.css$/.test(rel)) {
		return true;
	}

	// Directory entries whose parent is allowed are already covered above.
	return false;
}

function verifyBundle(zipPath) {
	let output;
	try {
		output = execFileSync('unzip', ['-l', zipPath], { encoding: 'utf8' });
	} catch (err) {
		fail('unzip command failed: ' + err.message);
	}

	const lines = output.split('\n');
	const entries = [];

	for (const line of lines) {
		// Skip header/summary lines; entries contain a path after the size column.
		const match = line.match(/^\s*\d+\s+\S+\s+\S+\s+(.+?)\s*$/);
		if (!match) {
			continue;
		}

		const entry = match[1];
		if (!isAllowedEntry(entry)) {
			fail('Non-whitelisted file found in bundle: ' + entry);
		}
		entries.push(entry);
	}

	for (const entry of entries) {
		console.log(entry);
	}
}

function bundle(options) {
	const version = validate(options);

	const distDir = path.join(ROOT, 'dist');
	const stagingDir = path.join(distDir, '.staging');
	const pluginDir = path.join(stagingDir, 'oneclickaccessibility');
	const zipPath = path.join(distDir, 'oneclickaccessibility2-fork-v' + version + '.zip');

	// Clean dist/ and recreate the staging area.
	fs.rmSync(distDir, { recursive: true, force: true });
	fs.mkdirSync(pluginDir, { recursive: true });

	// Stage files.
	copyIntoStaging(pluginDir, collectBundleFiles());

	// Zip.
	if (fs.existsSync(zipPath)) {
		fs.unlinkSync(zipPath);
	}

	try {
		execFileSync('zip', ['-r', zipPath, 'oneclickaccessibility/'], {
			cwd: stagingDir,
			stdio: 'inherit',
		});
	} catch (err) {
		fail('zip command not found — install it (e.g. apt-get install zip)');
	}

	// Cleanup staging.
	fs.rmSync(stagingDir, { recursive: true, force: true });

	// Verify.
	verifyBundle(zipPath);

	console.log('✓ Bundled dist/oneclickaccessibility2-fork-v' + version + '.zip');
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

function main() {
	const options = parseArgs(process.argv.slice(2));

	switch (options.step) {
		case 'check':
			check(options);
			break;
		case 'render':
			render(options);
			break;
		case 'bundle':
			bundle(options);
			break;
		default:
			console.error('Usage: node release.js <check|render|bundle> [--tag <tag>]');
			process.exit(1);
	}
}

main();
