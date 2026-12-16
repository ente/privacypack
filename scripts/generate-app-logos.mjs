import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "data/apps.json"), "utf8"));
const sources = JSON.parse(fs.readFileSync(path.join(root, "scripts/logo-sources.json"), "utf8"));
const logoDir = path.join(root, "public/app-logos");
fs.mkdirSync(logoDir, { recursive: true });

// Each new catalog entry must resolve to a genuine brand/app logo source.
// No initials, monograms, generated marks, or generic placeholders are allowed.
const sourceForId = {
    mappls: { remote: "mappls" },
    phonepe: { asset: "logos_apps_phonepe" },
    paytm: { asset: "logos_apps_paytm" },
    kodi: { asset: "logos_apps_kodi" },
    todoist: { asset: "logos_apps_todoist" },
    anydo: { asset: "official_anydo_png_base64", encoding: "base64" },
    ticktick: { asset: "logos_apps_ticktick" },
    superlist: { remote: "superlist" },
    trello: { asset: "logos_apps_trello" },
    asana: { asset: "logos_apps_asana" },
    monday_com: { asset: "logos_apps_monday" },
    clickup: { asset: "logos_apps_clickup" },
    super_productivity: { asset: "logos_apps_super_productivity" },
    open_todo: { asset: "official_opentodo_png_base64", encoding: "base64" },
    vikunja: { asset: "logos_apps_vikunja" },
    tasks_org: { asset: "official_tasks_org_png_base64", encoding: "base64" },
    taskito: { remote: "taskito" },
    nextcloud_tasks: { asset: "logos_apps_nextcloud_tasks" },
    spotify: { asset: "logos_apps_spotify" },
    youtube_music: { asset: "logos_apps_youtube_music" },
    apple_music: { asset: "logos_apps_apple_music" },
    jiosaavn: { remote: "jiosaavn" },
    gaana: { remote: "gaana" },
    amazon_music: { asset: "logos_apps_amazon_music" },
    deezer: { asset: "logos_apps_deezer" },
    tidal: { asset: "logos_apps_tidal" },
    navidrome: { asset: "logos_apps_navidrome" },
    music_assistant: { asset: "logos_apps_music_assistant" },
    soundbound: { remote: "soundbound" },
    openclaw: { asset: "logos_apps_openclaw" },
    hermes: { asset: "logos_apps_hermes" },
    n8n: { asset: "logos_apps_n8n" },
    affine: { asset: "logos_apps_affine" },
    appflowy: { asset: "logos_apps_appflowy" },
    raindrop: { asset: "logos_apps_raindrop_io" },
    instapaper: { asset: "logos_apps_instapaper" },
    karakeep: { asset: "logos_apps_karakeep" },
    linkwarden: { asset: "logos_apps_linkwarden" },
    hexos: { asset: "logos_apps_hexos" },
    zimaos: { asset: "logos_apps_zimaos" },
    homedock_os: { asset: "logos_apps_homedock_os" },
    unraid: { asset: "logos_apps_unraid" },
    umbrel: { asset: "logos_apps_umbrelos" },
    casaos: { asset: "logos_apps_casaos" },
};

async function readLogoSource(id) {
    const source = sourceForId[id];
    if (!source) {
        throw new Error(`No genuine logo source is configured for catalog id "${id}".`);
    }

    if (source.remote) {
        const url = sources.remoteSources?.[source.remote];
        if (!url) {
            throw new Error(`Missing remote logo URL for "${id}" (${source.remote}).`);
        }
        const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (!response.ok) {
            throw new Error(`Could not download logo for "${id}" from ${url}: HTTP ${response.status}.`);
        }
        return Buffer.from(await response.arrayBuffer());
    }

    const content = sources[source.asset];
    if (!content) {
        throw new Error(`Missing bundled logo asset "${source.asset}" for "${id}".`);
    }
    return source.encoding === "base64" ? Buffer.from(content, "base64") : Buffer.from(content, "utf8");
}

const apps = new Map();
for (const category of catalog.categories) {
    for (const app of [...category.mainstream_apps, ...category.private_alternatives]) {
        if (!apps.has(app.id)) apps.set(app.id, app.name);
    }
}

let generated = 0;
for (const id of apps.keys()) {
    const output = path.join(logoDir, `${id}.jpg`);
    if (!sourceForId[id]) {
        if (fs.existsSync(output)) continue;
        throw new Error(`No existing logo file or genuine logo source is available for catalog id "${id}".`);
    }

    const source = await readLogoSource(id);
    await sharp(source, { failOn: "warning", limitInputPixels: 4096 * 4096 })
        .resize(200, 200, {
            fit: "contain",
            background: "#ffffff",
            withoutEnlargement: false,
        })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 86, mozjpeg: true })
        .toFile(output);

    const metadata = await sharp(output).metadata();
    if (metadata.format !== "jpeg" || metadata.width !== 200 || metadata.height !== 200) {
        fs.rmSync(output, { force: true });
        throw new Error(`Generated logo for "${id}" is not a valid 200×200 JPEG.`);
    }
    generated += 1;
}

console.log(`Generated ${generated} genuine app logo(s); no placeholder marks are used.`);
