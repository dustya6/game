import { execFileSync } from 'child_process';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';

export interface DetectedGame {
  platform: 'steam' | 'epic' | 'riot' | 'ubisoft' | 'ea' | 'other';
  externalId: string | null;
  name: string;
}

const PUBLISHER_KEYWORDS: [RegExp, DetectedGame['platform']][] = [
  [/riot games|valorant|league of legends/i, 'riot'],
  [/ubisoft|uplay|assassin'?s creed|far cry|rainbow six/i, 'ubisoft'],
  [/electronic arts|^\s*ea\b|ea app|battlefield|fifa/i, 'ea'],
];

function regQuery(key: string, value: string): string | null {
  try {
    const out = execFileSync('reg', ['query', key, '/v', value], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const line = out.split(/\r?\n/).find((l) => l.includes(value));
    if (!line) return null;
    const parts = line.split(/\s{2,}|\t/);
    return parts[parts.length - 1]?.trim() || null;
  } catch {
    return null;
  }
}

function parseVdfPaths(content: string): string[] {
  const paths: string[] = [];
  const regex = /"path"\s+"((?:[^"\\]|\\.)*)"/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    paths.push(match[1].replace(/\\\\/g, '\\'));
  }
  return paths;
}

function detectSteam(): DetectedGame[] {
  const games: DetectedGame[] = [];
  const steamPath = regQuery('HKCU\\Software\\Valve\\Steam', 'SteamPath');
  if (!steamPath) return games;
  const libraries = [steamPath];
  const libraryFolders = join(steamPath, 'steamapps', 'libraryfolders.vdf');
  if (existsSync(libraryFolders)) {
    libraries.push(...parseVdfPaths(readFileSync(libraryFolders, 'utf8')));
  }
  const seen = new Set<string>();
  for (const lib of libraries) {
    const appsDir = join(lib, 'steamapps');
    if (!existsSync(appsDir)) continue;
    for (const file of readdirSync(appsDir)) {
      if (!file.startsWith('appmanifest_') || !file.endsWith('.acf')) continue;
      try {
        const content = readFileSync(join(appsDir, file), 'utf8');
        const appid = /"appid"\s+"(\d+)"/i.exec(content)?.[1];
        const name = /"name"\s+"((?:[^"\\]|\\.)*)"/i.exec(content)?.[1]?.replace(/\\"/g, '"');
        if (appid && name && !seen.has(appid)) {
          seen.add(appid);
          games.push({ platform: 'steam', externalId: appid, name });
        }
      } catch {
        // manifeste illisible, on ignore
      }
    }
  }
  return games;
}

function detectEpic(): DetectedGame[] {
  const games: DetectedGame[] = [];
  const datPath = 'C:\\ProgramData\\Epic\\UnrealEngineLauncher\\LauncherInstalled.dat';
  if (!existsSync(datPath)) return games;
  try {
    const data = JSON.parse(readFileSync(datPath, 'utf8')) as {
      InstallList?: { AppName?: string; DisplayName?: string }[];
    };
    for (const entry of data.InstallList ?? []) {
      const name = entry.DisplayName || entry.AppName;
      if (name) {
        games.push({ platform: 'epic', externalId: entry.AppName ?? null, name });
      }
    }
  } catch {
    // fichier illisible, on ignore
  }
  return games;
}

function detectFromUninstallKeys(): DetectedGame[] {
  const games: DetectedGame[] = [];
  const roots = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  ];
  const seen = new Set<string>();
  for (const root of roots) {
    let subkeys: string[] = [];
    try {
      const out = execFileSync('reg', ['query', root], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      subkeys = out
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.startsWith(root + '\\'));
    } catch {
      continue;
    }
    for (const key of subkeys) {
      const displayName = regQuery(key, 'DisplayName');
      if (!displayName) continue;
      for (const [pattern, platform] of PUBLISHER_KEYWORDS) {
        if (pattern.test(displayName) && !seen.has(displayName)) {
          seen.add(displayName);
          games.push({ platform, externalId: null, name: displayName });
          break;
        }
      }
    }
  }
  return games;
}

function detectMinecraft(): DetectedGame[] {
  const games: DetectedGame[] = [];
  const appData = process.env.APPDATA;
  if (appData && existsSync(join(appData, '.minecraft'))) {
    games.push({ platform: 'other', externalId: 'minecraft-java', name: 'Minecraft Java Edition' });
  }
  const packagesKey =
    'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\Repository\\Packages';
  try {
    const out = execFileSync('reg', ['query', packagesKey], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const seen = new Set<string>();
    for (const line of out.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith(packagesKey + '\\')) continue;
      const packageId = trimmed.slice(packagesKey.length + 1);
      if (!/minecraft/i.test(packageId) || seen.has(packageId)) continue;
      seen.add(packageId);
      const isBedrock = /MinecraftUWP|MinecraftWindowsBeta/i.test(packageId);
      games.push({
        platform: 'other',
        externalId: packageId,
        name: isBedrock ? 'Minecraft (Bedrock / Windows 10)' : 'Minecraft Launcher',
      });
    }
  } catch {
    // clé absente, on ignore
  }
  return games;
}

export function detectInstalledGames(): DetectedGame[] {
  if (process.platform !== 'win32') {
    return [];
  }
  return [
    ...detectSteam(),
    ...detectEpic(),
    ...detectFromUninstallKeys(),
    ...detectMinecraft(),
  ];
}
