#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const RULES = [
  [/—/, "em dash"],
  [/\s–\s/, "spaced en dash used as a dash"],
  [/\s-{1,2}\s(?=[a-z])/i, "hyphen used as a dash"],
  [/\b(it'?s|it is|that'?s|this is|they'?re|we'?re|i'?m|you'?re|is|are|was)\b[^.!?;:]{1,80},\s+not\s+\w/i, "\"X, not Y\" contrast"],
  [/\b(it'?s|it is|that'?s|this)\s+(not|isn'?t)\b[^.!?]{1,80}[,;.]\s*(it'?s|it is|that'?s|this is)\b/i, "\"it's not X, it's Y\" contrast"],
  [/\b(isn'?t|aren'?t|wasn'?t)\s+(just|only|merely|about)\b[^.!?]{0,80}\b(it'?s|it is|they'?re|but)\b/i, "\"isn't just X, it's Y\" contrast"],
  [/\bnot (just|only|merely)\b[^.!?]{1,80}\bbut( also)?\b/i, "\"not just X but Y\" contrast"],
  [/\bmore than (just )?an?\b/i, "\"more than a/just\" framing"],
  [/^(?=(?:\S+\s+){0,6}\S+[.!?]*$)[^,]{1,40},\s+not\s+\w+/i, "slogan \"X, not Y\" fragment"],
  [/^not (a|an|the|just|only|merely)\b/i, "\"Not a ...\" fragment"],
  [/,\s+not\s+(?!counting\b|including\b|counted\b|included\b|yet\b|all\b|every\b|always\b|only\b)\w+(\s+\w+){0,3}\s*,/i, "mid-sentence \", not Y,\" contrast"]
];

const BANNED = [
  "in today's market", "in today's fast-paced", "ever-changing", "ever-evolving", "navigate the complexities",
  "navigating the complexities", "real estate journey", "your journey", "look no further", "rest assured",
  "seamless", "seamlessly", "elevate", "unlock", "unlocking", "delve", "dive in", "dive into", "deep dive",
  "game-changer", "game changer", "tailored to your", "your trusted", "trusted partner", "nestled",
  "whether you're buying or selling", "whether you are buying or selling", "it's worth noting", "at the end of the day",
  "the bottom line is", "here's the thing", "the truth is", "let's be honest", "no pressure, no pitch",
  "data you can trust", "peace of mind", "every step of the way", "dream home", "stress-free", "hassle-free",
  "world-class", "cutting-edge", "state-of-the-art", "second to none", "a testament to", "rich tapestry"
];

const decode = (s) => s
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'")
  .replace(/&mdash;/g, "—").replace(/&ndash;/g, "–").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/’|‘/g, "'");

function textOfHtml(html) {
  const parts = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.stringify(JSON.parse(m[1]), (_, v) => {
      if (typeof v === "string" && !/^https?:|^[#@/]/.test(v) && /\s/.test(v)) parts.push(v);
      return v;
    });
  }
  for (const m of html.matchAll(/<meta[^>]+(?:name|property)="(?:description|og:description|twitter:description|og:title|twitter:title|og:image:alt)"[^>]*content="([^"]*)"/g)) {
    parts.push(m[1]);
  }
  for (const m of html.matchAll(/\balt="([^"]+)"/g)) parts.push(m[1]);
  for (const m of html.matchAll(/\baria-label="([^"]+)"/g)) parts.push(m[1]);
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|svg|template)\b[\s\S]*?<\/\1>/g, " ")
    .replace(/<\/(p|li|h[1-6]|div|section|figcaption|td|th|title|span|a|button|label|option|summary|blockquote)>/g, ". ")
    .replace(/<[^>]+>/g, " ");
  parts.push(body);
  return decode(parts.join("\n"));
}

function textOfJson(raw) {
  const parts = [];
  JSON.stringify(JSON.parse(raw), (_, v) => {
    if (typeof v === "string" && !/^https?:|^assets\//.test(v)) parts.push(v);
    return v;
  });
  return decode(parts.join(".\n"));
}

function findProblems(text) {
  const problems = [];
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  for (const s of sentences) {
    for (const [re, why] of RULES) if (re.test(s)) problems.push(`${why}: "${s.slice(0, 140)}"`);
    const lower = s.toLowerCase();
    for (const phrase of BANNED) if (lower.includes(phrase)) problems.push(`stock phrase "${phrase}": "${s.slice(0, 140)}"`);
  }
  return [...new Set(problems)];
}

const report = [];
const html = await readFile(path.join(ROOT, "index.html"), "utf8");
for (const p of findProblems(textOfHtml(html))) report.push(`index.html: ${p}`);

for (const rel of ["data/projects.json", "data/notes.json"]) {
  const raw = await readFile(path.join(ROOT, rel), "utf8");
  for (const p of findProblems(textOfJson(raw))) report.push(`${rel}: ${p}`);
}

if (report.length) {
  console.error(`Copy checks failed (${report.length}):\n${report.map((r) => `- ${r}`).join("\n")}`);
  process.exit(1);
}
console.log("Copy checks passed.");
