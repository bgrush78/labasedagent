import Image from "@11ty/eleventy-img";
import fs from "node:fs";
import path from "node:path";

const SITE = JSON.parse(fs.readFileSync("src/_data/site.json", "utf8"));
const LA_HOODS = ["Highland Park", "Eagle Rock", "Silver Lake", "Echo Park", "Los Feliz", "Mount Washington", "Boyle Heights", "El Sereno", "Lincoln Heights", "Koreatown", "West Adams", "Hollywood", "North Hollywood", "Van Nuys", "Sherman Oaks", "Glassell Park", "Cypress Park"];
const RANK = { "Active": 0, "Coming soon": 1, "Pending": 2, "Sold": 3 };
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

async function pic(src, alt = "", sizes = "100vw", eager = false) {
  if (!src) return "";
  const load = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  if (/^https?:/.test(src)) return `<img src="${esc(src)}" alt="${esc(alt)}" ${load}>`;
  const file = path.join("src", decodeURIComponent(src));
  try {
    const m = await Image(file, {
      widths: [480, 900, 1500, "auto"], formats: ["webp", "jpeg"],
      outputDir: "_site/img/", urlPath: "/img/", sharpOptions: { failOn: "none" },
      sharpWebpOptions: { quality: 80 }, sharpJpegOptions: { quality: 82 }
    });
    const set = f => m[f].map(i => i.srcset).join(", ");
    const b = m.jpeg.at(-1);
    return `<picture><source type="image/webp" srcset="${set("webp")}" sizes="${sizes}"><img src="${b.url}" srcset="${set("jpeg")}" sizes="${sizes}" width="${b.width}" height="${b.height}" alt="${esc(alt)}" ${load} decoding="async"></picture>`;
  } catch (e) {
    // One bad upload should never take the whole site down.
    console.warn(`[photo skipped] ${src}: ${e.message}`);
    return fs.existsSync(file) ? `<img src="${esc(src)}" alt="${esc(alt)}" ${load}>` : "";
  }
}

export default function (cfg) {
  cfg.addPassthroughCopy("src/assets");
  cfg.addPassthroughCopy("src/uploads");
  cfg.addPassthroughCopy("src/admin");
  cfg.addPassthroughCopy("src/_redirects");
  cfg.ignores.add("src/admin/**");

  cfg.addAsyncShortcode("pic", pic);

  cfg.addCollection("posts", api => api.getFilteredByGlob("src/posts/*.md")
    .filter(p => !p.data.draft).sort((a, b) => b.date - a.date));
  cfg.addCollection("properties", api => api.getFilteredByGlob("src/properties/*.md")
    .filter(p => !p.data.hidden)
    .sort((a, b) => (RANK[a.data.status] ?? 9) - (RANK[b.data.status] ?? 9)
      || !a.data.cover - !b.data.cover // homes still waiting on a photo go last
      || (a.data.order ?? 999) - (b.data.order ?? 999)
      || new Date(b.data.soldDate || b.data.listDate || 0) - new Date(a.data.soldDate || a.data.listDate || 0)));

  cfg.addFilter("tel", s => "+1" + String(s).replace(/\D/g, ""));
  cfg.addFilter("year", () => new Date().getFullYear());
  // Home page photo wheel: up to 8 homes, and the grid below never repeats them.
  // Homes with the wheel switched off stay off the home page and show on /properties only.
  const inWheel = a => a.filter(p => p.data.cover && p.data.wheel !== false).slice(0, 8);
  cfg.addFilter("inWheel", inWheel);
  cfg.addFilter("notInWheel", a => { const w = inWheel(a); return a.filter(p => p.data.cover && p.data.wheel !== false && !w.includes(p)); });
  cfg.addFilter("withPhoto", a => a.filter(p => p.data.cover));
  cfg.addFilter("withoutPhoto", a => a.filter(p => !p.data.cover));
  cfg.addFilter("limit", (a, n) => a.slice(0, n));
  cfg.addFilter("money", n => n ? "$" + Number(n).toLocaleString("en-US") : "");
  cfg.addFilter("num", n => n ? Number(n).toLocaleString("en-US") : "");
  cfg.addFilter("day", d => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }));
  cfg.addFilter("iso", d => new Date(d).toISOString().slice(0, 10));
  cfg.addFilter("json", v => JSON.stringify(v ?? "").replace(/</g, "\\u003c"));
  cfg.addFilter("price", d => d.status === "Sold" ? (d.soldPrice || d.price) : d.price);
  cfg.addFilter("slugStatus", s => String(s).toLowerCase().replace(/\s+/g, "-"));
  cfg.addFilter("paras", s => String(s || "").trim().split(/\n\s*\n/).map(p => `<p>${p}</p>`).join("\n"));
  cfg.addFilter("readTime", html => Math.max(1, Math.round(String(html || "").replace(/<[^>]+>/g, " ").split(/\s+/).length / 230)));
  // Builds a link straight into the team's live search for one city or neighborhood.
  const searchUrl = (a, base) => {
    const q = [];
    if (a.kind === "neighborhood") q.push(["neighborhood", a.name], ["city", "Los Angeles"]);
    else q.push(["city", a.name]);
    q.push(["state", "CA"]);
    return base.replace(/\/$/, "") + "/search?" + q.map(([k, v]) => `s[locations][0][${k}]=${encodeURIComponent(v)}`).join("&");
  };
  cfg.addFilter("searchUrl", searchUrl);
  // Section list for long posts, read from the headings the post already has.
  cfg.addFilter("toc", html => [...String(html).matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map(m => ({ id: m[1], text: m[2].replace(/<[^>]+>/g, "") })));
  cfg.addFilter("polish", html => {
    const used = {};
    return String(html)
      .replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, l, t) => {
        let id = t.replace(/<[^>]+>|&[^;]+;/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
        if (used[id]) id += "-" + (++used[id]); else used[id] = 1;
        return `<h${l} id="${id}">${t}</h${l}>`;
      })
      // Town buttons inside posts go to live listings for that town.
      .replace(/(<a class="cta-pill" href=")[^"]*("[^>]*>)([^<]+)/g, (_, a, b, t) => {
        const hood = LA_HOODS.find(h => h === t.trim());
        return a + esc(searchUrl({ name: t.trim(), kind: hood ? "neighborhood" : "city" }, SITE.searchBase)) + b + t;
      })
      .replace(/href="\/(contact|buyers|sellers|faq|blog)\.html"/g, 'href="/$1"')
      .replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, "</table></div>");
  });

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: false, htmlTemplateEngine: "njk",
    templateFormats: ["njk", "md"]
  };
}
