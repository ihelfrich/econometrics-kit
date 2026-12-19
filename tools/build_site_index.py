#!/usr/bin/env python3
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
assets_data = root / "assets" / "data"
assets_data.mkdir(parents=True, exist_ok=True)

entries = [{
    "type": "module", "title": "Analysis lab: Regression and adjustment",
    "summary": "Simulate omitted-variable bias, trace partial regression and investigate influential observations with exact Econometrics Kit exports.",
    "tags": ["interactive", "regression", "OLS", "FWL", "omitted variable bias", "influence", "leverage", "Cook"],
    "level": "Intermediate and advanced", "path": "Labs/Regression/",
}, {
    "type": "module", "title": "Analysis lab: Uncertainty and repeated samples",
    "summary": "Compare conventional, HC1 and clustered confidence intervals, simulate coverage with Monte Carlo uncertainty, and export the exact sample and Econometrics Kit commands.",
    "tags": ["interactive", "inference", "confidence intervals", "Monte Carlo", "heteroskedasticity", "clustering", "standard errors", "power"],
    "level": "Intermediate and advanced", "path": "Labs/Inference/",
}, {
    "type": "module", "title": "Analysis lab: Merge and reshape",
    "summary": "Trace source records and cells through merges and reshapes. Inspect duplicate keys, missing matches, conflicting values and retained samples; export a complete Econometrics Kit project.",
    "tags": ["interactive", "merge", "reshape", "keys", "duplicates", "data preparation", "panel", "wide", "long"],
    "level": "Beginner to advanced", "path": "Labs/Data/",
}, {
    "type": "module", "title": "Analysis lab: Instrumental variables",
    "summary": "Trace first stages and 2SLS, distinguish weak instruments from exclusion failures, inspect Anderson–Rubin confidence sets and export exact Econometrics Kit commands.",
    "tags": ["interactive", "IV", "2SLS", "instruments", "weak instruments", "Anderson Rubin", "endogeneity", "exclusion"],
    "level": "Advanced", "path": "Labs/IV/",
}, {
    "type": "module", "title": "Project lab: a firm-year panel from merged file to results table",
    "summary": "Build a panel analysis in Econometrics Kit step by step on a simulated firm-year file or your own: lags, sample rules, winsorizing, clustered regression, firm fixed effects, Poisson with zeros and a side-by-side results table.",
    "tags": ["interactive", "panel", "xtset", "fixed effects", "areg", "cluster", "winsorize", "poisson", "margins", "estimates table", "own data", "project"],
    "level": "Intermediate and advanced", "path": "Labs/Project/",
}]

practice_path = assets_data / "practice-lessons.json"
if practice_path.exists():
    for item in json.loads(practice_path.read_text()):
        entries.append({
            "type": "module", "title": f"Browser practice: {item['title']}",
            "summary": item["summary"], "tags": ["practice", "interactive", "econometrics"],
            "level": item["level"], "path": f"Learn/#{item['id']}",
        })

investigation_path = assets_data / "lab-investigations.json"
if investigation_path.exists():
    for item in json.loads(investigation_path.read_text()):
        entries.append({
            "type": "module", "title": f"Guided investigation: {item['title']}",
            "summary": item["summary"], "tags": ["practice", "interactive"] + (["IV", "instrumental variables", "inference"] if item["lab"] == "iv" else ["merge", "reshape", "data preparation"]),
            "level": item["level"], "path": item["path"],
        })

scripts_path = root / "ScriptLibrary" / "scripts.json"
worked_path = assets_data / "worked-examples.json"
if worked_path.exists():
    for item in json.loads(worked_path.read_text()):
        entries.append({
            "type": "script", "title": f"Worked example: {item['title']}",
            "summary": item["summary"], "tags": ["Econometrics Kit", "do-file", "worked example", item["id"]],
            "level": item["level"], "path": f"CodeLibrary/?example={item['id']}",
        })
        for index, guide in enumerate(item.get("guides", [])):
            if not guide.get("question"):
                continue
            entries.append({
                "type": "script", "title": f"Panel example: {item['sections'][index]}",
                "summary": guide["explanation"], "tags": ["panel", "fixed effects", "within-between", "Econometrics Kit"],
                "level": item["level"], "path": f"CodeLibrary/?example={item['id']}&section=section-{index}",
            })
if scripts_path.exists():
    scripts = json.loads(scripts_path.read_text())
    for item in scripts:
        entries.append({
            "type": "script",
            "title": item["title"],
            "summary": item["summary"],
            "tags": item.get("tags", []),
            "level": item.get("level", ""),
            "path": f"ScriptLibrary/script.html?id={item['id']}",
        })

zt_modules = [
    ("Econometric mindset", "ZeroToHero/modules/00-econometric-mindset.html", ["concepts", "design"], "module"),
    ("Analysis foundations", "ZeroToHero/modules/01-analysis-foundations.html", ["workflow", "analysis"], "module"),
    ("OLS intuition", "ZeroToHero/modules/02-ols-intuition.html", ["ols", "math"], "module"),
    ("Limited outcomes", "ZeroToHero/modules/03-limited-outcomes.html", ["binary", "count"], "module"),
]
for title, path, tags, typ in zt_modules:
    entries.append({
        "type": typ,
        "title": f"Zero-to-Hero: {title}",
        "summary": "Graduate-ready module in the Zero-to-Hero path.",
        "tags": tags,
        "level": "Graduate",
        "path": path,
    })

for title, path, tags in [
    ("Coffee chain weekly", "ZeroToHero/datasets/coffee-chain.html", ["dataset", "panel", "retail"]),
    ("Warehouse picking", "ZeroToHero/datasets/warehouse-picking.html", ["dataset", "ops", "productivity"]),
    ("Fulfillment delays", "ZeroToHero/datasets/fulfillment-delays.html", ["dataset", "logit", "count"]),
]:
    entries.append({
        "type": "dataset",
        "title": title,
        "summary": "Clean dataset with documentation and starter code.",
        "tags": tags,
        "level": "All",
        "path": path,
    })

for title, path, tags in [
    ("Project 01: Promo impact + staffing", "ZeroToHero/projects/project-01.html", ["project", "ols"]),
    ("Project 02: Delay risk + delay days", "ZeroToHero/projects/project-02.html", ["project", "logit", "count"]),
]:
    entries.append({
        "type": "project",
        "title": title,
        "summary": "Applied project with deliverables and Econometrics Kit workflows.",
        "tags": tags,
        "level": "Graduate",
        "path": path,
    })

biz_modules = [
    ("Foundations and workflow", "Business/modules/00-foundations.html", ["workflow", "analysis"], "module"),
    ("Linear regression basics", "Business/modules/01-linear-regression.html", ["ols"], "module"),
]
for title, path, tags, typ in biz_modules:
    entries.append({
        "type": typ,
        "title": f"Econometrics Kit for Business: {title}",
        "summary": "Graduate methods aligned module.",
        "tags": tags,
        "level": "Graduate",
        "path": path,
    })

# The Path and its two practice pages, listed before the navigation pages.
curriculum = [{
    "type": "module", "title": "The Path: from a first question to graduate econometrics",
    "summary": "Eight stages that put the Kit's figures, drills, Console problems, lessons and labs in one order, with where to start for each kind of learner and your progress in this browser.",
    "tags": ["path", "curriculum", "stages", "where to start", "sampling", "regression", "identification", "research designs", "time series", "simulation"],
    "level": "Beginner to advanced", "path": "Learn/Path/",
}, {
    "type": "module", "title": "Interactive figures",
    "summary": "Figures that open on a fixed seeded draw and ask for a prediction before they move: the spread of the data against the standard error of the mean, leverage and influence by dragging a point, and more by stage.",
    "tags": ["interactive", "figures", "predict", "standard error", "sampling distribution", "leverage", "influence", "Cook's distance", "simulation"],
    "level": "Beginner to advanced", "path": "Learn/Figures/",
}, {
    "type": "module", "title": "Drills",
    "summary": "Short randomized items in contrast sets, scored at once: standard deviation or standard error, odds or probability, logs or levels, which threat, which design.",
    "tags": ["practice", "drills", "contrast", "SD", "SE", "odds", "logs", "reference category", "omitted variable bias", "research design"],
    "level": "Beginner to advanced", "path": "Learn/Drills/",
}]
entries.extend(curriculum)

pages = [
    ("Econometrics Kit Home", "index.html", ["home"]),
    ("Zero-to-Hero Overview", "ZeroToHero/index.html", ["overview"]),
    ("Script Library", "ScriptLibrary/index.html", ["scripts"]),
    ("Worked Econometrics Kit examples", "CodeLibrary/index.html", ["code", "library", "scripts", "panel"]),
    ("Code Library Architecture", "CodeLibrary/architecture.html", ["code", "library", "docs"]),
    ("Code Library Innovation", "CodeLibrary/innovation.html", ["code", "library", "docs"]),
    ("Code Library Transformation", "CodeLibrary/transformation.html", ["code", "library", "docs"]),
    ("Method comparison", "MethodLab/index.html", ["methods", "research design", "assumptions", "linear probability", "covariance"]),
    ("Script Builder", "ScriptLibrary/builder.html", ["scripts", "builder"]),
    ("Site Search", "Search/index.html", ["search"]),
    ("Workspace", "Workspace/index.html", ["workspace"]),
    ("Topics Map", "Topics/index.html", ["topics", "map"]),
    ("Reading Library", "Readings/index.html", ["readings", "references"]),
]
for title, path, tags in pages:
    entries.append({
        "type": "page",
        "title": title,
        "summary": "Compare outcome models, proposed research designs and inference assumptions; retain qualifications in the exported comparison." if path.startswith("MethodLab/") else "Primary navigation page.",
        "tags": tags,
        "level": "All",
        "path": path,
    })

(assets_data / "site-index.json").write_text(json.dumps(entries, indent=2) + "\n")
print("Wrote site-index.json with", len(entries), "entries")
