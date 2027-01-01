// Generated from doorlessai/explainer-video (MIT). Do not edit by hand.
import type { Palette } from './api';

export type StyleTexture = 'paper' | 'film' | 'clean';
export type StyleKind = 'paper' | 'type' | 'flat';

export type CatalogStyle = {
  id: string;
  title: string;
  category: string;
  tagline: string;
  channel: string;
  image: string;
  starterPrompt: string;
  mood: string;
  palette: Palette;
  guide: string;
  texture: StyleTexture;
  kind: StyleKind;
  order: number;
  station: string;
};

export const STYLE_STATIONS: { id: string; title: string }[] = [{"id": "01-product-launch", "title": "Product & App Showcases"}, {"id": "02-viral-shorts", "title": "Viral Shorts & Countdowns"}, {"id": "03-ai-tech", "title": "AI Workflows & Tech Reviews"}, {"id": "04-documentary", "title": "Investigations, Scams & True Crime"}, {"id": "05-finance-maps", "title": "Business, Money & Global Maps"}, {"id": "06-science-3d", "title": "How Things Work & Cutaways"}, {"id": "07-courses-books", "title": "Mindset, Psychology & Books"}, {"id": "08-creative-brand", "title": "Cinematic Essays & Visual Craft"}];

export const STYLE_CATALOG: CatalogStyle[] = [
 {
  "id": "kinetic-stomp-drums",
  "title": "Percussion Type Stomp",
  "category": "Viral Shorts & Countdowns",
  "tagline": "Full-bleed color inversions and beat-synced typographic slams built for fast-paced teasers.",
  "channel": "",
  "image": "/styles/kinetic-stomp-drums.webp",
  "starterPrompt": "Explain high-voltage product teasers & sizzle openers in 30 seconds",
  "mood": "Percussion Type Stomp — Full-bleed color inversions and beat-synced typographic slams built for fast-paced teasers.",
  "palette": {
   "colors": [
    "#BEF264",
    "#09090B",
    "#2563EB",
    "#FB7185",
    "#FFFFFF"
   ],
   "ink": "#09090B",
   "paper": "#FFFFFF",
   "bg": "#BEF264"
  },
  "guide": "# 43 · Apple Don't-Blink Percussion Type Slam (kinetic-stomp-drums)\n## Visual DNA & Commercial Purpose\nModeled after iconic high-BPM keynote sizzle films (*Don't Blink* / *100 Things*),\nkinetic-stomp-drums turns punchy launch copy into physical percussion. Instead of static dark\nscreens or slow crossfades, every ~2.25s–2.5s beat flips the ENTIRE full-bleed viewport across\nfive high-voltage colors while viewport-filling grotesk words slam inward on analytical springs\nwith rotated slabs, swooping cursor strikes, and spinning geometric sunbursts.\n\n## Assigned Palette & Color-Inversion Cycle\n- Electric Lime (#BEF264):\n  Act 0 cold-open hook surface, Beat 06 strobe inversion, and Act 3 hero highlight slab.\n- Pitch Obsidian (#09090B):\n  Ultra-crisp black stomp typography on bright fields, Beat 04 overdrive bg, and Act 3 studio void.\n- Hyper Cobalt (#2563EB):\n  Act 1 prompt-engineering full-bleed backdrop and Act 3 specification badge.\n- Hot Coral (#FB7185):\n  Act 2 60fps render-engine backdrop and Act 3 finale perimeter strobe.\n- Pure Flash White (#FFFFFF):\n  Beat 02 full-screen color inversion, crisp backing slabs, and high-contrast Cobalt/Obsidian copy.\nMade for: High-voltage product teasers & sizzle openers, Thumb-stopping X, TikTok & Shorts launch ads. Core techniques: Beat Color Inversion, Spring Type Slam, Kinetic Sunburst, Percussion Camera.",
  "texture": "clean",
  "kind": "type",
  "order": 11,
  "station": "02-viral-shorts"
 },
 {
  "id": "year-wrapped-recap",
  "title": "Annual Wrapped Reel",
  "category": "Viral Shorts & Countdowns",
  "tagline": "Kinetic geometric ribbons, rolling milestone odometers, ranked highlights, and summary persona card.",
  "channel": "",
  "image": "/styles/year-wrapped-recap.webp",
  "starterPrompt": "Explain annual product, saas & creator wrapped recaps in 30 seconds",
  "mood": "Annual Wrapped Reel — Kinetic geometric ribbons, rolling milestone odometers, ranked highlights, and summary persona card.",
  "palette": {
   "colors": [
    "#1E0038",
    "#FF007F",
    "#CCFF00",
    "#00F5D4",
    "#FF6D00"
   ],
   "ink": "#1E0038",
   "paper": "#CCFF00",
   "bg": "#1E0038"
  },
  "guide": "# 14 · Spotify-Grade Wrapped Data Showreel (year-wrapped-recap)\n## Visual DNA & Creator Use Case\nInspired by Spotify Wrapped, GitHub Unwrapped, and Apple Music Replay, this style turns annual product telemetry, community milestones, or creator stats into a 100% full-bleed maximalist color celebration.\nEvery single act saturates 85%–95% of the frame with bold neo-brutalist borders, stepped Memphis geometry, kinetic display typography, and tactile holographic foil surfaces designed to trigger instant screenshots and social shares.\n\n## Color Palette & Material System\n| Role | Hex | Visual Usage |\n| :--- | :--- | :--- |\n| Cosmic Plum | #1E0038 | Neo-brutalist card ink, deep contrast outlines, and central arch stage |\n| Festival Magenta | #FF007F | Starburst wedges, hard offset drop shadows, #2 pill, and holo aura |\n| Acid Lime | #CCFF00 | Primary hero accents, #1 leaderboard pill, odometer slots, and captions |\n| Electric Mint | #00F5D4 | Stepped Memphis inner arches, #3 leaderboard pill, and tarot foil |\n| Solar Tangerine | #FF6D00 | Warm stepped rings, #4 leaderboard pill, and celebratory confetti |\n\n## Rendering Layer Architecture\n- Layer 1 (#ywr-bg Backplate Canvas): Full-bleed procedural geometry (16-wedge starbursts, concentric Memphis arches, diagonal color splits, and festival burst rings).\n- Layer 2 (stage.domLayer UI Cards): Crisp neo-brutalist CSS3 containers, overflow: hidden mechanical odometer columns, and 3D perspective(1300px) holographic foil cards.\n- Layer 3 (stage.ctx Top Overlay): Four-point kinetic sparkles, cinema light-leak atmosphere, \"kinetic_pop\" word highlights, and \"shutter\" transitions.\nMade for: Annual product, SaaS & creator Wrapped recaps, GitHub Unwrapped & community milestone showreels. Core techniques: Starburst Ribbons, Rolling Odometer, Memphis Geometry, 3D Holo Tarot.",
  "texture": "clean",
  "kind": "type",
  "order": 13,
  "station": "02-viral-shorts"
 },
 {
  "id": "receipt-expose-scroll",
  "title": "Itemized Cost Receipt Unroll",
  "category": "Viral Shorts & Countdowns",
  "tagline": "An adding machine follows a cabin quote all the way to checkout.",
  "channel": "",
  "image": "/styles/receipt-expose-scroll.webp",
  "starterPrompt": "Explain checkout breakdowns in 30 seconds",
  "mood": "Itemized Cost Receipt Unroll — An adding machine follows a cabin quote all the way to checkout.",
  "palette": {
   "colors": [
    "#211D22",
    "#FF5C68",
    "#EABB84",
    "#FFF0CE",
    "#75696C"
   ],
   "ink": "#211D22",
   "paper": "#FFF0CE",
   "bg": "#211D22"
  },
  "guide": "# 74 · Itemized Cost Receipt Unroll\n\n长账单逐项暴击揭秘\n\nKeep the warm roll bright against the adding-machine body. A single red marker supplies the running commentary. Its oval is retraced imperfectly like a physical felt tip.\n## Composition\n\nOn landscape the receipt feeds beside the current amount. On portrait the receipt hangs above it. The active item travels into the middle of the aperture before the marker completes its circle.\nMade for: Checkout breakdowns, Travel budgets. Core techniques: Perspective paper feed, Thermal print grain, Hand-drawn fee circles, Stacked markup ruler.",
  "texture": "film",
  "kind": "flat",
  "order": 16,
  "station": "02-viral-shorts"
 },
 {
  "id": "quote-highlighter-reel",
  "title": "Editorial Book Quote Highlighter",
  "category": "Viral Shorts & Countdowns",
  "tagline": "An open clothbound book becomes a two-color pull quote you can pass on.",
  "channel": "",
  "image": "/styles/quote-highlighter-reel.webp",
  "starterPrompt": "Explain original poetry reels in 30 seconds",
  "mood": "Editorial Book Quote Highlighter — An open clothbound book becomes a two-color pull quote you can pass on.",
  "palette": {
   "colors": [
    "#372E2B",
    "#D79A35",
    "#438E73",
    "#FAEBCB",
    "#382B22"
   ],
   "ink": "#382B22",
   "paper": "#FAEBCB",
   "bg": "#372E2B"
  },
  "guide": "# 89 · Editorial Book Quote Highlighter\n\n精装金句荧光笔划线短片\n\nA clothbound journal opens onto an original line written for this demo. Amber ink marks the first phrase and emerald carries the rest of the thought. Mara Vale is the fictional journal author depicted in the engraved medallion.\nMade for: Original poetry reels, Reading journal excerpts. Core techniques: Affine page projection, Seeded rag-paper fibers, Chisel-nib ink geometry, Intaglio portrait.",
  "texture": "paper",
  "kind": "paper",
  "order": 18,
  "station": "02-viral-shorts"
 },
 {
  "id": "casually-minimal-doodle",
  "title": "Deadpan Minimalist Stick Doodle",
  "category": "Viral Shorts & Countdowns",
  "tagline": "A crooked marker line, an uncomfortably long stare and a chart that gives away the joke.",
  "channel": "Casually Explained · 4.1M",
  "image": "/styles/casually-minimal-doodle.webp",
  "starterPrompt": "Explain workplace satire in 30 seconds",
  "mood": "Deadpan Minimalist Stick Doodle — A crooked marker line, an uncomfortably long stare and a chart that gives away the joke.",
  "palette": {
   "colors": [
    "#FFFFFF",
    "#000000",
    "#79C9FF",
    "#F40000",
    "#F7BA61",
    "#C5ECFD",
    "#FAFF0C",
    "#BB3EE0",
    "#75FF59"
   ],
   "ink": "#000000",
   "paper": "#FFFFFF",
   "bg": "#FFFFFF"
  },
  "guide": "# Casually Explained Deadpan MS-Paint Doodle\n极简涂鸦线稿与冷幽默科普卡\n\nA Meeting About Meetings · 24 seconds · 30 fps · 16:9 and 9:16\n\nAn employee complains about too many meetings. His manager proposes another one. Their hands meet, their faces turn photographic, and the two of them hold the pose a little too long.\n## Drawing the joke\n\nBegin on white. Give the speaker two dot eyes, a short level mouth and an oversized, slightly lopsided head. Let the red tie point straight down even when the arms are flung up. Draw each outline once and keep it still through the pause. A single blink should be visible.\n\nUse black strokes of roughly 4–7 logical pixels, with thinner detail for calendar rulings and coffee steam. Leave the fill flat. Shape changes, large areas of white and a hard cut to a much louder image supply the contrast. The gold projection screen and the rainbow pyramid follow the classroom and diagram shots in the channel reference.\n\n| Use | Color |\n| --- | --- |\n| Canvas and outlines | #FFFFFF and #000000 |\n| Shirt and tie | #79C9FF and #F40000 |\n| Projection screen and upper trim | #F7BA61 and #FBDDAB |\n| Sky and sand | #C5ECFD and #F1CD98 |\n| Pyramid, base to peak | #75FF59, #FAFF0C, #BB3EE0, #5BA5FE, #D5000C |\n| Meetings and decisions | #F40000 and #1667D9 |\n\nSet dialogue in regular Comic Sans MS with Chalkboard SE and local cursive fallbacks. A short pen stroke can identify the speaker. Use the same hand for diagrams, rotating labels along the plane they describe. All lettering goes through st.drawText with a width limit.\nMade for: Workplace satire, Social psychology explainers. Core techniques: Canvas 2D line art, Cutout reaction poses, Stepped chart reveals.",
  "texture": "paper",
  "kind": "paper",
  "order": 20,
  "station": "02-viral-shorts"
 },
 {
  "id": "infographics-flat-motion",
  "title": "Bold Flat Motion Infographic",
  "category": "Viral Shorts & Countdowns",
  "tagline": "A broker takes a four-dollar coupon from the bank steps to a crowded market and a classroom.",
  "channel": "The Infographics Show · 15.5M",
  "image": "/styles/infographics-flat-motion.webp",
  "starterPrompt": "Explain economic explainers in 30 seconds",
  "mood": "Bold Flat Motion Infographic — A broker takes a four-dollar coupon from the bank steps to a crowded market and a classroom.",
  "palette": {
   "colors": [
    "#2DC9B3",
    "#6FE0CC",
    "#D9A947",
    "#AD3131",
    "#6C8782",
    "#0D0C2B",
    "#F5F3E7"
   ],
   "ink": "#0D0C2B",
   "paper": "#F5F3E7",
   "bg": "#2DC9B3"
  },
  "guide": "# Bold Flat Character Motion Infographic\n\n高饱和粗线条矢量科普动画剧场\n\nThe four-dollar coupon · 四美元的息票 follows a fictional bond from the bank steps to a classroom. A broker holds up a coupon worth $4 a year. When the bond's price halves, the payment stays fixed and the current yield doubles.\n## Directing the cast\n\nThe six supplied in-video frames from The Infographics Show guide the staging. Use full-bleed flat color, broad silhouettes and simple faces. Build depth with a row of smaller figures behind a desk, overlapping shoulders in the foreground and short oval shadows under shoes. Keep the largest areas of sky and wall clean. Reserve the repeating ornament for the red close-up.\n\n| Set | Colors | Action |\n| --- | --- | --- |\n| Bank steps | Limestone #F5F3E7, sky #97CED1, lawn #CADB73 | The broker raises a green-edged coupon. An investor gestures back. |\n| Hearing room | Ochre #D9A947, wood #C89D8A | The chair turns toward a dial as the needle sweeps from 4% to 8%. |\n| Market | Turquoise #2DC9B3, mint #6FE0CC | Opposing arrows rock on their post. The middle trader looks from buyer to seller. |\n| Classroom | Sage #6C8782, white #FFFFFF, navy #0D0C2B | The teacher compares ten coins with five. A falling red arrow joins the stacks. |\n| Coupon close-up | Red #AD3131, cream #FFFAE3, green #278C79 | The broker shows the calculation on a certificate with the opening coupon's seal. |\n\nGive each recurring character a recognizable hairline, jacket and accessory. The eyes blink separately from the mouth movements. Use thick round strokes for sleeves and finer lines for brows, glasses and seams. Set wrist targets in head-relative coordinates. The two arm segments meet at a calculated elbow, and the cuffs rotate with the forearms. Draw the held object between the sleeves and hands.\n\n## Cutting the 24 seconds\n\nAt 30 fps the five shots start on frames 0, 138, 276, 420 and 570. Open mid-gesture. Pull back to the group, cut close to the chair, pan across the market, then push toward the board as the lower price appears. Hold the last calculation through frame 719. The cut timings are original to this demo.\n\nKeep words on objects. Use bold white sans-serif lettering with a small offset shadow for street signs and dark numerals on cream paper or a white board. The opening price uses a compact calendar tab. Route every label through st.drawText so the stage records the transformed bounds.\nMade for: Economic explainers, Public policy stories. Core techniques: Canvas 2D, Articulated character rigs, ExplainerStage camera, Three.js vector math.",
  "texture": "paper",
  "kind": "paper",
  "order": 21,
  "station": "02-viral-shorts"
 },
 {
  "id": "algorithm-manim-canvas",
  "title": "Animated Algorithm Visualizer",
  "category": "AI Workflows & Tech Reviews",
  "tagline": "Watch two search fronts cross a river of violet ink and trace the same shortest path.",
  "channel": "Reducible · 338K",
  "image": "/styles/algorithm-manim-canvas.webp",
  "starterPrompt": "Explain shortest paths and route planning in 30 seconds",
  "mood": "Animated Algorithm Visualizer — Watch two search fronts cross a river of violet ink and trace the same shortest path.",
  "palette": {
   "colors": [
    "#100D25",
    "#361080",
    "#7B32E3",
    "#D9C6FF",
    "#A7C5FF",
    "#FFF568",
    "#FFFBFF"
   ],
   "ink": "#100D25",
   "paper": "#FFFBFF",
   "bg": "#100D25"
  },
  "guide": "# Algorithm Waves on Canvas · 算法形态渐变画布\n\nDijkstra vs A*: Watching Search Waves Collide · 24 seconds · 30 fps · minimal_pad\n## Art direction\n\nThe @Reducible references pair fine road lines and luminous yellow marks with large serif type. Draw the city in lavender over a grainy violet wash that falls into deep slate. Leave a dark channel between the banks. Keep the camera overhead so the two bridges stay easy to compare.\nMade for: Shortest paths and route planning, Visual comparisons of search algorithms. Core techniques: ExplainerStage Canvas 2D, Three.js vectors and splines, Dijkstra and A* search traces, Marching squares contours.",
  "texture": "clean",
  "kind": "flat",
  "order": 27,
  "station": "03-ai-tech"
 },
 {
  "id": "tool-stack-blueprint",
  "title": "Solo Creator Tech Stack Layers",
  "category": "AI Workflows & Tech Reviews",
  "tagline": "Explode a one-person production line into four glass plates and follow one idea through it.",
  "channel": "",
  "image": "/styles/tool-stack-blueprint.webp",
  "starterPrompt": "Explain creator workflow tours in 30 seconds",
  "mood": "Solo Creator Tech Stack Layers — Explode a one-person production line into four glass plates and follow one idea through it.",
  "palette": {
   "colors": [
    "#0B1832",
    "#7DE7FF",
    "#C8FF7A",
    "#EFF7FC",
    "#AC9FFF"
   ],
   "ink": "#0B1832",
   "paper": "#EFF7FC",
   "bg": "#0B1832"
  },
  "guide": "# 82 · Solo Creator Tech Stack Layers\n\nAn exploded assembly drawing for a studio that fits on one desk. The same three source slips become writing, frames, and two delivered formats.\n## Twenty-second cut\n\nOpen the packed assembly, then isolate Research, Writing, Pure-Code Motion, and Distribution in four successive lens positions. The active plate slides forward while packets bridge the exposed terminals.\n\n| Time | Shot | On-screen readout |\n| --- | --- | --- |\n| 0–4 s | One studio. | ASSEMBLY   /   FOUR-LAYER STACK |\n| 4–8 s | Research | INPUT   /   SOURCE NOTES |\n| 8–12 s | Writing | HANDOFF   /   SCRIPT |\n| 12–16 s | Pure-Code Motion | BUILD   /   FRAME SEQUENCE |\n| 16–20 s | Distribution | OUTPUT   /   WIDE + VERTICAL |\nMade for: Creator workflow tours, Production pipeline explainers. Core techniques: Axonometric projection, Exploded glass assembly, Layer-local vector masks, Inter-layer light beams.",
  "texture": "clean",
  "kind": "flat",
  "order": 38,
  "station": "03-ai-tech"
 },
 {
  "id": "dayone-docu-essay",
  "title": "Monochrome Ink & Crimson Essay",
  "category": "Investigations, Scams & True Crime",
  "tagline": "A shadow offers one more minute. A bedside clock keeps the receipt.",
  "channel": "Day One Films · 200K",
  "image": "/styles/dayone-docu-essay.webp",
  "starterPrompt": "Explain personal essays about attention and sleep in 30 seconds",
  "mood": "Monochrome Ink & Crimson Essay — A shadow offers one more minute. A bedside clock keeps the receipt.",
  "palette": {
   "colors": [
    "#0C0C0C",
    "#040404",
    "#2B2C3E",
    "#646470",
    "#DFDECD",
    "#EEE9D5",
    "#CF2D32"
   ],
   "ink": "#040404",
   "paper": "#EEE9D5",
   "bg": "#0C0C0C"
  },
  "guide": "# Monochrome Ink & Crimson Essay / 冷灰线条与单点猩红视觉随笔\n\nDay One Films · YOUR BRAIN IS FRIED\n\nIn *The Night Is Yours* (夜晚属于你), a shadow takes the last of a tired viewer’s energy while his phone keeps glowing. At 2:07 he reaches across the pillow and turns it face down.\n## Ink and light\n\nDraw the room in side elevation. Run one fine floor line beneath the feet and furniture. Give the bedside drawer a single knob, the window four panes and the quilt one long, uneven fold. Let the room disappear into the wall between those marks. Keep the back of the boy’s head visible in the mirror.\n\n| Ink | Use |\n| --- | --- |\n| #0C0C0C and #040404 | Matte wall and the visitor’s solid silhouette |\n| #646470 and #2B2C3E | Fine cool-gray edges and the dark quilt |\n| #DFDECD and #EEE9D5 | The boy, uncoated tag stock and the recovered charge |\n| #CF2D32 | Marker ink, with lighter crimson on the eyes, digits and charge lead |\n\nKeep the red halo close to the black figure. A much smaller pool of cool light belongs to the phone. Let it vanish halfway through the flip. At dawn, raise the value of the window and battery to ivory. The only saturated hue is crimson. A fixed, seeded grain tile gives the black a faint tooth.\n\nThe visitor has sloping bars for eyes. The boy has dot pupils, heavy brows and a tiny mouth. Move his gaze before his hand. Keep the mouth still until the phone goes dark.\nMade for: Personal essays about attention and sleep, Visual investigations of hidden costs. Core techniques: Canvas ink silhouettes and articulated character poses, Three.js Bézier paths for charge transfer and marker strokes, Hand-lettered captions and seven-segment clock, Seeded grain, localized light and dual-aspect camera blocking.",
  "texture": "clean",
  "kind": "type",
  "order": 48,
  "station": "04-documentary"
 },
 {
  "id": "kento-bento-blueprint",
  "title": "Paper-Cut Heist Blueprint",
  "category": "Investigations, Scams & True Crime",
  "tagline": "A broken cord, three suspects and two photographs trace a missing theatre mask.",
  "channel": "Kento Bento · 1.3M",
  "image": "/styles/kento-bento-blueprint.webp",
  "starterPrompt": "Explain heist reconstructions in 30 seconds",
  "mood": "Paper-Cut Heist Blueprint — A broken cord, three suspects and two photographs trace a missing theatre mask.",
  "palette": {
   "colors": [
    "#18171F",
    "#EEB474",
    "#38452B",
    "#476C96",
    "#4E2B4B",
    "#FAF3ED",
    "#B53031"
   ],
   "ink": "#18171F",
   "paper": "#FAF3ED",
   "bg": "#18171F"
  },
  "guide": "# Kento Bento Paper-Cut Heist Storyboard\n\nKento Bento 纸艺卡通案件故事板 · The Missing Fox / 消失的狐面\n\nA theatre guard finds a bell hanging from a snapped red braid. Three minutes separate a photograph of a fox mask on display from another showing it on an actor. The actor lifts the mask and gives himself away.\n\nThis is a fictional case. The Kento Bento reference and the supplied contact sheet guide the drawing. The story, mask design, cut lengths and printed times are original to this demo.\n## Drawing the scene\n\n- Build the face around a broad forehead, rounded cheeks and a short chin. Taper the brows and upper lids to points. Keep the irises small, clip them inside the white of the eye and let the gaze land before the mouth changes.\n- Preserve the different light sources in the reference. Use amber skin #EEB474 over an olive uniform #38452B in the guard room. At the doorway, cool the skin to #CECCDA and set the plum coat #4E2B4B against blue #476C96 and deep ink #030109.\n- In the last shot, let the ivory mask #FAF3ED and red ribbon #B53031 stand out against near-black burgundy #10070A. Draw one hard shadow under the hair and jaw. Reserve soft shadows for the paper, pins and raised mask.\n- Keep the paper grain stationary. Use a soft edge falloff, with the brightest region around the eyes or the clue. Leave the portraits free of text. The only type in the picture is bold monospaced time on the bottom margins of the two prints.\nMade for: Heist reconstructions, Witness accounts. Core techniques: Canvas 2D, Articulated ink portraits, Architectural cutaway, Seeded paper grain.",
  "texture": "paper",
  "kind": "paper",
  "order": 50,
  "station": "04-documentary"
 },
 {
  "id": "metro-line-growth",
  "title": "Metro Line Growth",
  "category": "Business, Money & Global Maps",
  "tagline": "Follow a waterfront railway across the river and out to the suburbs, one station at a time.",
  "channel": "Metro Liner · 69K",
  "image": "/styles/metro-line-growth.webp",
  "starterPrompt": "Explain metro histories in 30 seconds",
  "mood": "Metro Line Growth — Follow a waterfront railway across the river and out to the suburbs, one station at a time.",
  "palette": {
   "colors": [
    "#ACCCDF",
    "#DEDEDC",
    "#EC1625",
    "#1244C7",
    "#008949",
    "#E7AA00",
    "#101216"
   ],
   "ink": "#101216",
   "paper": "#DEDEDC",
   "bg": "#ACCCDF"
  },
  "guide": "# 109 · Metro Line Growth / 地铁线路年代生长图\n\n1900 to 2026: How One Rail Grid Rewired a Megacity follows the fictional Bay City Metro. The coastline, opening dates and distances illustrate a possible network history. The geographic map and typography take their cues from @MetroLiner.\n## The map\n\nKeep the camera overhead. Give each district its own street bearing and block size. White avenues, pale grey courtyards, muted parkland and blue water make the saturated routes easy to follow. The piers, bridges and twin runways help viewers recognise the same places as the map gets smaller.\n\nUse small white stops edged in the line colour. A second service turns the stop into a larger black ring and sends two pulses across the junction. Reserve the heaviest black type for the year. Set the city name, calendar scale and running totals directly over the bay.\nMade for: Metro histories, Rail expansion plans. Core techniques: Three.js centripetal route splines, Seeded Canvas 2D street atlas, Arc-length station openings and distance counter, ExplainerStage dual-aspect camera.",
  "texture": "clean",
  "kind": "type",
  "order": 64,
  "station": "05-finance-maps"
 },
 {
  "id": "ops-room-track",
  "title": "Tactical Radar & Naval Unit Tracks",
  "category": "Business, Money & Global Maps",
  "tagline": "Follow a fleet and an air wing past a moonlit coastline, one GMT fix at a time.",
  "channel": "The Operations Room · 1.45M",
  "image": "/styles/ops-room-track.webp",
  "starterPrompt": "Explain animated maritime history in 30 seconds",
  "mood": "Tactical Radar & Naval Unit Tracks — Follow a fleet and an air wing past a moonlit coastline, one GMT fix at a time.",
  "palette": {
   "colors": [
    "#071C29",
    "#226065",
    "#81905A",
    "#64DBFF",
    "#FF6552",
    "#FFCF78",
    "#FFF9E9"
   ],
   "ink": "#071C29",
   "paper": "#FFF9E9",
   "bg": "#071C29"
  },
  "guide": "# 113 · Operations Room Unit Tracks / 作战室单位航迹动画\n\nOperation Watchtower: Real-Time Task Force Plot runs for 24 seconds at 30 fps. The film follows two formations past Savo Island on a single continuous chart. The coastline, distances, clock readings and movements are illustrative. They do not reconstruct a historical movement log.\n## Visual direction\n\n- View from above. Borrow the overhead silhouettes, strong black keylines and warm white rounded lettering of The Operations Room. Keep the principal aircraft and ship large enough to read their orientation from the wings and bow.\n- Night chart. Raking light picks out olive ridges against a deep blue sea. A seeded coastline drives the sand rim, turquoise shelf and depth contours. A thin graticule and translucent mint sweep sit beneath the route ink.\n- Reading the plot. Warm red marks the air wing and cyan marks the ships. An arch and a circle distinguish the two even without color. Solid paths show travel to date, dashed arrows show the remaining course. Small dots are two seconds apart. Outlined fixes coincide with the four-second log entries.\n- Time and sound. The GMT dial advances continuously. The lower-left time holds the moment of the last entry. Keep the docu_drone bed low under the clicks and the ping at the minute change.\n\n## Camera score\n\n| Seconds | Action |\n| --- | --- |\n| 0–4 | Open on both moving groups and the full channel. |\n| 4–8 | Follow the wing past Savo as the view closes in. |\n| 8–12 | Keep the fleet’s turn and curved wakes in view. |\n| 12–16 | Hold both groups at the central crossing as GMT rolls to 06:00:00. |\n| 16–20 | Follow the banking aircraft out of the close view. |\n| 20–24 | Widen to reveal the two completed trails and the fleet approaching Savo. |\n\nThe landscape camera holds north up. Portrait turns the channel along the long axis and rotates the compass with the chart. Keep the lettering upright in screen space. Both cuts sample the same Three.js splines by distance, including the positions of the trailing units.\nMade for: Animated maritime history, Fleet and air movement timelines. Core techniques: Procedural coastal hillshade and bathymetric contours, Three.js arc-length Catmull–Rom tracks, Canvas vector formations and foaming wakes, Time-synced GMT dial and range rings.",
  "texture": "clean",
  "kind": "type",
  "order": 65,
  "station": "05-finance-maps"
 },
 {
  "id": "naval-convoy-chart",
  "title": "Naval Convoy Chart",
  "category": "Business, Money & Global Maps",
  "tagline": "Follow a convoy from a banked aerial view to the pencil line on a wartime chart.",
  "channel": "House of History · 367K",
  "image": "/styles/naval-convoy-chart.webp",
  "starterPrompt": "Explain naval history documentaries in 30 seconds",
  "mood": "Naval Convoy Chart — Follow a convoy from a banked aerial view to the pencil line on a wartime chart.",
  "palette": {
   "colors": [
    "#121725",
    "#454F65",
    "#B6B9C2",
    "#F4EDDA",
    "#AB3026",
    "#EBA755"
   ],
   "ink": "#121725",
   "paper": "#F4EDDA",
   "bg": "#121725"
  },
  "guide": "# 121 · Naval Convoy Chart / 海战船队航迹图\n\nStation 05-business-maps · Business, Money & Global Maps · 商业拆解、财富逻辑与全球地图\n\nThe viewer starts behind an aircraft, sees the voyage on a chart, then drops to deck height to see what one lost ship meant. The last shot returns to the same tilted sea. Gaps between the wakes tell the story.\n## Reference and visual hierarchy\n\nThe reference is the supplied thumbnail for House of History’s Japan’s Disastrous Convoy Hi-71: 1944. The channel snapshot and empty comparison list are preserved in style.json. No reference image, channel logo, video frame or network asset is loaded by the demo.\n\n- Reserve the upper right for the silver HI-71 block. Its five outlines have a dark extrusion, a narrow highlight, a graphite middle and a second silver reflection near the foot. Keep the title level as the horizon rolls.\n- Balance the title with an olive airframe and two smaller silhouettes on the left. A red roundel and warm chart pin carry the only saturated red before the night scene.\n- The light falls through cloud just right of centre. The sea grades from a pale horizon to slate blue and near-black foreground. Grain, glints and V-shaped wakes distinguish surface movement from camera movement.\n- Use ivory condensed capitals, wide tracking and a light keyline against a shaded lower edge. Dates sit beside a compass. Keep chart labels upright and attach the changing escort count with a fine leader.\n\n| Colour | Use |\n| --- | --- |\n| #121725 | Keel, shadow and title edge |\n| #454F65 | Open water |\n| #B6B9C2 | Steel reflections and cloud breaks |\n| #F4EDDA | Names, dates and compass |\n| #AB3026 | Roundels and ports |\n| #EBA755 | Route accents, tonnage and reflected fire |\nMade for: Naval history documentaries, Merchant shipping and convoy routes. Core techniques: Three.js airframe projection, Procedural ocean and storm clouds, Engraved route chart, Time-sampled wakes.",
  "texture": "clean",
  "kind": "type",
  "order": 68,
  "station": "05-finance-maps"
 },
 {
  "id": "rise-fall-map-essay",
  "title": "Bold Flat History Character & Map",
  "category": "Business, Money & Global Maps",
  "tagline": "Two envoys agree on a price. A flag comes down and Alaska changes color.",
  "channel": "History Scope · 573K",
  "image": "/styles/rise-fall-map-essay.webp",
  "starterPrompt": "Explain diplomatic history in 30 seconds",
  "mood": "Bold Flat History Character & Map — Two envoys agree on a price. A flag comes down and Alaska changes color.",
  "palette": {
   "colors": [
    "#F57783",
    "#067447",
    "#F5CD4B",
    "#010026",
    "#3CD96C",
    "#F3B351",
    "#181419",
    "#FFF6D9",
    "#679FA4"
   ],
   "ink": "#010026",
   "paper": "#FFF6D9",
   "bg": "#F57783"
  },
  "guide": "# Bold Flat History Character & Map / 粗线扁平历史人物与版图叙事\n\nHistory Scope · Why Is Russia Like This?\n\nThe Alaska Purchase follows a single shape. First it appears on a sheet of paper between two envoys. At the end it fills the frame, changes color and gains a new flag. Keep the paper and the territory tied to the same outline when changing the subject.\n## Drawing the cast\n\nDraw the figures facing the audience. Start with short boots, one continuous coat silhouette and a broad face. Use a rounded near-black contour (#181419), a single peach skin tone and two oval eyes with pinprick highlights. The fur brim, beard and double row of buttons identify the Russian envoy. The American wears a top hat and a red bow tie. Let the eyes move first, then tilt the head or swing an arm from the shoulder. Hold the feet still.\n\nThe six supplied stills suggest a distinct background for each idea. Use a soft dark edge on the pink two-shot (#F57783) and the green money field (#067447). Keep faces and costumes flat. For the port, build the walls, roofs, firs and pier from solid planes on midnight blue (#010026). The diagonal split uses mint, green and amber. Reserve red for small interruptions like the wax seal and the question marks.\nMade for: Diplomatic history, Territorial change. Core techniques: Articulated Canvas 2D characters and cutout props, Axonometric harbor and Three.js sailing curve, Projected Natural Earth coastlines and a clipped territory wipe, Hard cuts and aspect-specific camera blocking.",
  "texture": "paper",
  "kind": "paper",
  "order": 74,
  "station": "05-finance-maps"
 },
 {
  "id": "ancient-civ-mapboard",
  "title": "Ancient Civilization Mapboard",
  "category": "Business, Money & Global Maps",
  "tagline": "Ink portraits give way to a parchment atlas of sea crossings, coastal cities and painted pottery.",
  "channel": "Epimetheus · 718K",
  "image": "/styles/ancient-civ-mapboard.webp",
  "starterPrompt": "Explain ancient history explainers in 30 seconds",
  "mood": "Ancient Civilization Mapboard — Ink portraits give way to a parchment atlas of sea crossings, coastal cities and painted pottery.",
  "palette": {
   "colors": [
    "#FCF8EE",
    "#211711",
    "#E61710",
    "#E4BD78",
    "#87B9BB",
    "#203D62"
   ],
   "ink": "#211711",
   "paper": "#FCF8EE",
   "bg": "#FCF8EE"
  },
  "guide": "# Ancient Civilization Mapboard · 上古文明地图板\n\nReference · Epimetheus — *Who Were the Philistines?*\n\nOpen like an illustrated history book. Set a small black question above an oversized vermilion name on warm white. Frame three frontal faces with two outward profiles. Give each plume its own cut edge, shaft and color, then pick out gold brow bands with small dark outlines. Keep the thumbnail’s black letterbox bars and signature out of the artwork.\n\n| Time | Picture and movement |\n| --- | --- |\n| 0–4 s | Push in on five ink portraits. Read the question directly from the title. |\n| 4–11.8 s | Follow a square sail across blue-green water. Advance the Bronze–Iron timeline and trace two dashed, conjectural routes toward the same strip of coast. |\n| 11.8–18.8 s | Enlarge the coastal plain. Stamp Gaza, Ashkelon and Ashdod from south to north, then Ekron and Gath inland. Repeat the center portrait as a visual key. |\n| 18.8–24 s | Hold Ashkelon in view beside a painted vessel. Let the bird and geometric bands carry the close-up. |\n\nMap and type · Layer a seeded paper wash, engraved waves, pale coastal rims, ochre mountain hatching and a terracotta region. Use serif capitals for territories, italics for water and upright names beside city dots. Keep narration on the torn lower margin. In portrait, stack the faces, reframe the coast, and move the pottery beneath the map.\n\nProduction · 24 seconds at 30 fps. Canvas draws the plates and type. Three.js supplies the elevated Bézier paths. Use the low docu_drone bed, with quiet paper turns and a dry stamp on each settlement. All positions and reveals follow stage time.\n\nHistorical scope · The portraits and pottery are illustrative reconstructions. The shaded region is schematic and the arrows show possible crossings. For the five-city tradition and locally made Aegean-style ceramics, see The Metropolitan Museum of Art, *Assyria to Iberia*.\nMade for: Ancient history explainers, Migration and settlement maps. Core techniques: Canvas 2D ink portraits, Three.js Bézier routes, Seeded parchment grain, Two-scale coastal cartography.",
  "texture": "paper",
  "kind": "paper",
  "order": 75,
  "station": "05-finance-maps"
 },
 {
  "id": "polymatter-vector-econ",
  "title": "Pastel Vector Economics",
  "category": "Business, Money & Global Maps",
  "tagline": "Follow one bag of tortilla chips from a store roof to a doorstep and isolate the online markup.",
  "channel": "PolyMatter · 1.9M",
  "image": "/styles/polymatter-vector-econ.webp",
  "starterPrompt": "Explain retail pricing in 30 seconds",
  "mood": "Pastel Vector Economics — Follow one bag of tortilla chips from a store roof to a doorstep and isolate the online markup.",
  "palette": {
   "colors": [
    "#191F18",
    "#F0F7EF",
    "#13359D",
    "#F9F4E8",
    "#D56242",
    "#64AEA5",
    "#192D49",
    "#64C66A"
   ],
   "ink": "#191F18",
   "paper": "#F0F7EF",
   "bg": "#191F18"
  },
  "guide": "# PolyMatter Crisp Pastel Vector Economics · 极简低饱和矢量经济图解\n\nOne bag, two prices follows a seven-ounce bag of tortilla chips from a supermarket to a doorstep. The film measures the difference between the two displayed prices. It makes no claim about how much the driver earns or what the trip costs.\n## Visual reference\n\nThe supplied PolyMatter contact sheet mixes documentary inserts with editorial graphics. This demo adapts the aerial grocery comparison in frame 4 and the divided relief map in frame 1. It draws the package, city, courier and terrain in code. The footage and thumbnail pixels stay out of the render. The cut timing is an interpretation of still references.\n\n- Place one white-edged pack above the highlighted store roof. Point back to the roof with a short white arrow. Keep the second pack straight, with a contact shadow on the white listing. The cobalt wash grows stronger toward the listing.\n- On relief, keep the blacks green (#191F18). Set warm white figures (#F0F7EF) in heavy monospace, with a smaller tracked legend above. Pair green marks (#64C66A) with a narrow luminous seam. Both marks refer to the two example prices.\n- At street level, simplify to cream daylight (#F9F4E8), terracotta cargo (#D56242), teal cab (#64AEA5) and navy shadows (#192D49). Hold the van against a slower skyline. Match its front wheel to the closing coin.\nMade for: Retail pricing, Last-mile logistics. Core techniques: Seeded aerial cartography, Foil product cutouts, Tracked route, Wheel-to-coin match cut.",
  "texture": "paper",
  "kind": "paper",
  "order": 79,
  "station": "05-finance-maps"
 },
 {
  "id": "bazbattles-war-parchment",
  "title": "Parchment Heraldry Battle Map",
  "category": "Business, Money & Global Maps",
  "tagline": "Ivory portraits and gilded standards track two armies across a crimson relief map.",
  "channel": "BazBattles · 724K",
  "image": "/styles/bazbattles-war-parchment.webp",
  "starterPrompt": "Explain campaign histories in 30 seconds",
  "mood": "Parchment Heraldry Battle Map — Ivory portraits and gilded standards track two armies across a crimson relief map.",
  "palette": {
   "colors": [
    "#681B20",
    "#44151B",
    "#485D5B",
    "#181509",
    "#375328",
    "#C8B8A9",
    "#FFFCD7"
   ],
   "ink": "#181509",
   "paper": "#FFFCD7",
   "bg": "#681B20"
  },
  "guide": "# BazBattles Illuminated Battle Map · 古地图兵推与纹章动画\n\nThe Battle of the Drava · Metadata · BazBattles reference\n\nA gold arrow crosses the pale northern frontier. A cut to the Adriatic reveals two armies on the move. Their standards stay visible as the camera closes in on the river. The final pullback shows which force holds the crossing.\n\nThe five shots form an illustrative campaign map. The coastline, engraved likenesses, troop counts and routes are original schematic artwork. The six supplied in-video frames guide the color, icon sizes and hierarchy. The timing is an interpretation of those stills.\n## Drawing the map\n\nKeep the camera directly overhead. The atlas uses oxblood land #681B20, blue-grey water #485D5B and dark umber beyond the border #181509. Seeded height fields cast pale ridges across the Alps. Break the washes with short paper fibres and scattered dark flecks. The black vignette belongs to the lens. The relief, ink and islands move with the terrain.\n\nPlace an ivory bust on a five-sided die and overlap its shoulders with a narrow enameled nameplate. Use warm gilt for the place names, Palatino or a classical serif fallback, and a dark keyline for lettering over red. Reserve the torn vellum strip for the year. The battle name appears only at the closest cut.\nMade for: Campaign histories, Frontier maps. Core techniques: Canvas 2D hillshading, Three.js spline paths, Seeded engraving and parchment grain.",
  "texture": "paper",
  "kind": "paper",
  "order": 81,
  "station": "05-finance-maps"
 },
 {
  "id": "geohistory-map-chronicle",
  "title": "Flat Atlas & Border Timelapse",
  "category": "Business, Money & Global Maps",
  "tagline": "Follow the line between two German states until it disappears from the map.",
  "channel": "Geo History · 1.04M",
  "image": "/styles/geohistory-map-chronicle.webp",
  "starterPrompt": "Explain border changes in 30 seconds",
  "mood": "Flat Atlas & Border Timelapse — Follow the line between two German states until it disappears from the map.",
  "palette": {
   "colors": [
    "#1585AB",
    "#F2F2F2",
    "#F55464",
    "#8EA2F9",
    "#F690F6",
    "#FFDE14"
   ],
   "ink": "#1585AB",
   "paper": "#F2F2F2",
   "bg": "#1585AB"
  },
  "guide": "# GeoHistory Flat Borders & Atlas Morph\n\nGeoHistory 高精平面版图演变图 · Business, Money & Global Maps · 24 seconds · 30 fps\n\nGerman Reunification, 1989–1990 opens on two territories. The camera follows demonstrations in Leipzig, a breach in the Berlin Wall and the arrival of a common currency. A wider map gathers the treaty signatories. One uninterrupted field of color replaces the two states.\n\nThe visual reference is the in-video atlas in Geo History’s history of Germany. The six reference frames informed the colors, relative label sizes, date tabs, key and circular symbols. The demo draws its own graphics.\n## Drawing the atlas\n\n| Layer | Treatment |\n| --- | --- |\n| Water and land | Fill the frame with Baltic blue #1585AB. Lay down neutral #F2F2F2 land and a very faint seeded grain. Keep the lighting uniform. |\n| Territory | Fill West Germany in periwinkle #8EA2F9 and East Germany in coral #F55464. Clip the eastern layer to the national outline. Sweep orchid #F690F6 across both to cover the internal frontier. |\n| Linework | Draw subdued blue rivers, hairline gray borders and a darker plum contour for the subject. Divide stroke widths by camera scale so the lines stay fine during the push into Berlin. |\n| Labels | Use regular Gill Sans with Trebuchet MS and Verdana fallbacks. Center town names above dark dots. The event and date use white type on translucent charcoal rectangles. Reserve the white-edged chapter plate for the final change. |\n| Symbols | Set flags and hand-drawn pictograms inside black circular outlines. Use yellow #FFDE14 behind illustrations. Limit shadow and highlight to the disks and chapter plate. |\n| Chronology | The moving dot beneath the date shows elapsed film time. Each tick marks a cut. The stage player controls seeking. Match lower-right legend rows to the current fills. |\n\n## Authoring and capture\n\n- Each camera key in shots holds longitude, latitude and scale. The local projection uses 72 horizontal units per degree east and 100 vertical units per degree south, centered on 10° E, 51° N. The same transform locates every town and symbol.\n- Tune wide and tall separately. Portrait keeps Bonn and Berlin inside the narrow field by reducing the eastward pan. Place the dateline and legend relative to st.safe. Use st.drawText for every label, including engraved lettering.\n- All paths compile once. Animation derives from stage time\nMade for: Border changes, Diplomatic history. Core techniques: Canvas 2D, Natural Earth vector paths, Projected city anchors, Animated border and territory masks.",
  "texture": "clean",
  "kind": "type",
  "order": 83,
  "station": "05-finance-maps"
 },
 {
  "id": "oversimplified-history-stage",
  "title": "Comic Character & Map History",
  "category": "Business, Money & Global Maps",
  "tagline": "Two armies cross Europe for one carrot. A horse settles the dispute.",
  "channel": "OverSimplified · 9.71M",
  "image": "/styles/oversimplified-history-stage.webp",
  "starterPrompt": "Explain history spoofs in 30 seconds",
  "mood": "Comic Character & Map History — Two armies cross Europe for one carrot. A horse settles the dispute.",
  "palette": {
   "colors": [
    "#FAF0E7",
    "#393536",
    "#538B34",
    "#5DAA2A",
    "#646043",
    "#3B51B7",
    "#C31136",
    "#BC682A"
   ],
   "ink": "#393536",
   "paper": "#FAF0E7",
   "bg": "#FAF0E7"
  },
  "guide": "# OverSimplified Chibi Map Comedy / OverSimplified Q版火柴人与趣味战争地图\n\nThe War of the Last Carrot · 最后一根胡萝卜之战\n\nA stable hand reports a shortage. Two armies converge on a single carrot. The horse eats it and gets crowned. This is an original fictional skit. Its map exaggerates the Channel coast for legibility.\n## Drawing the joke\n\nUse the animated stable, field and solitary figure in the supplied OverSimplified reference sheet as the model for the staging. The sponsor cutaways use a different photographic treatment. Keep the cartoon full bleed. The black bands in the contact sheet belong to the source framing.\n\n- Draw broad cream ovals in #FAF0E7, small dot eyes, a short mouth and one clean black stroke per arm. Make the coat narrower than the head. The moustache, sash, rosette and plume identify the speakers at map scale.\n- Let the eyebrows and mouth change on a cut. Save the big white eyes for the instant something goes wrong. Hold the body still for the reply.\n- Put the stable in muted gray and brown with a small amber light. The exterior moves from #5DAA2A to #538B34 grass, with #646043 road shadows. Use thin background lines and dark foreground outlines. Apply the same seeded grain at every exposure.\n- Set short spoken lines in bold Comic Sans MS with local rounded fallbacks. Use white letters with a dark stroke for asides. Give orders a hand-shaped white balloon. Keep text in the stage registry with st.drawText.\nMade for: History spoofs, Animated campaign maps. Core techniques: Canvas 2D, Articulated cutouts, Curved front arrows, Reaction zooms.",
  "texture": "clean",
  "kind": "flat",
  "order": 84,
  "station": "05-finance-maps"
 },
 {
  "id": "kurzgesagt-cosmos",
  "title": "Flat Vector Science Cosmos",
  "category": "How Things Work & 3D Cutaways",
  "tagline": "A seaside expedition follows a beam of white light through a crystal and into a sky full of color.",
  "channel": "Kurzgesagt – In a Nutshell · 25.9M",
  "image": "/styles/kurzgesagt-cosmos.webp",
  "starterPrompt": "Explain light and color experiments in 30 seconds",
  "mood": "Flat Vector Science Cosmos — A seaside expedition follows a beam of white light through a crystal and into a sky full of color.",
  "palette": {
   "colors": [
    "#78EBF9",
    "#56FFE8",
    "#153E32",
    "#3D1662",
    "#FF5770",
    "#ED278F",
    "#FFD349",
    "#F2FFFA"
   ],
   "ink": "#3D1662",
   "paper": "#F2FFFA",
   "bg": "#78EBF9"
  },
  "guide": "# Kurzgesagt Bold Vector Cosmos · Kurzgesagt 高饱和扁平矢量宇宙科普\n\nA Rainbow in a Crystal / 晶体里的彩虹 follows a pilot and a robot as they lift a crystal out of the spray, test it and watch white light separate into colors. The 24-second demo runs at 30 fps. Its five shots share one visual anchor, a lilac prism with a white glint on its upper point.\n\nThe six supplied in-video frames from Kurzgesagt – In a Nutshell guide the staging. The top row gives us the waterline, screen light and deep green machine room. The bottom row establishes the scale of the faces, the hand between them and the marbled sky. The catalog benchmark identifies the channel. The optics story and shot timings are original.\n## Color and light\n\n| Paint | Where to use it |\n| --- | --- |\n| Sky #78EBF9 · water #56FFE8 · foam #F2FFFA | Separate sky and sea with a thin dark turquoise horizon. Long white strokes race past in the foreground. |\n| Hull #12547A · visor seal #304B65 | Give light objects a dark neighbor. Keep the edge thickest under the boat and inside the helmet. |\n| Lab #153E32 · screen violet #3D1662 · magenta #ED278F | Keep the corners dark. Pool green light on the desk and let the magenta screen silhouette the wing. |\n| Suit #58A697 · mint #A5D6BE · lemon #F8FD55 | Repeat the mint on the shoulder caps and helmet. Yellow warms the face from below. |\n| Coral #FF5770 · gold #FFD349 | Carry the pilot’s scarf and the robot’s gold shell into the bands of the final planet. |\n| Indigo #364085 · lavender #C692C6 · peach #FFBC84 | Fold these hues into the distant sky. Preserve sharp silhouettes in front of it. |\n\nUse broad, rounded Bézier shapes for faces, wings and armor. Cut angular facets only into the prism. Reserve soft radial light for the sun, crystal, screen and reflected color. Let the darkest shapes touch bright fills without a uniform black outline. Fill each native frame edge to edge.\n\n## Native framing and lettering\n\n- 1920 × 1080 keeps text within x 96–1824 and y 72–988. Track the entire boat, frame the bird to the left of the laptop, then bracket the crystal with two large faces. Both labels use the open upper right.\n- 1080 × 1920 keeps text within x 72–1008 and y 140–1700. Raise the horizon relative to the deck, bring the mouse and diagrams below the keys, stagger the faces and lower the hand. Stack planet, prism and crew vertically. Center the labels above the action.\nMade for: Light and color experiments, Character-led science stories. Core techniques: Canvas 2D vector animation, Three.js vector math, Articulated character rigs, Procedural marbling.",
  "texture": "clean",
  "kind": "type",
  "order": 87,
  "station": "06-science-3d"
 },
 {
  "id": "clean-vector-explainer",
  "title": "Clean Vector Explainer",
  "category": "How Things Work & 3D Cutaways",
  "tagline": "A tiny runner pushes a giant switch. Each morning, a colored signal traces the habit taking shape.",
  "channel": "Simply Animated Visuals · 120K",
  "image": "/styles/clean-vector-explainer.webp",
  "starterPrompt": "Explain habit formation and behavioral science in 30 seconds",
  "mood": "Clean Vector Explainer — A tiny runner pushes a giant switch. Each morning, a colored signal traces the habit taking shape.",
  "palette": {
   "colors": [
    "#B9E6F7",
    "#162A45",
    "#FF7848",
    "#3677F6",
    "#16B994",
    "#FFF8E6"
   ],
   "ink": "#162A45",
   "paper": "#FFF8E6",
   "bg": "#B9E6F7"
  },
  "guide": "# Clean Vector Explainer · 极简矢量视觉科普\n\nA white figure in a vermilion scarf leans into a switch bigger than its body. By the final shot the same switch clicks over unaided. Keep the camera side-on so the change in effort reads from the silhouette alone.\n## Visual language\n\n- Draw the runner with round joints, a thin midnight outline and a cool shadow on the far limbs. Let the trailing scarf show speed and direction.\n- Layer sunlit peaks, lake reflections and a dark foreground beneath a clear patch of sky. Reserve that sky for one tracked uppercase heading and one sentence.\n- Give each physical card a distinct color and shape. Orange keeps time, blue carries the stride and green smiles on landing. Keep the shallow bevels and contact shadows consistent across scales.\n- Match motion across cuts. Settle the switch with a spring, ring the bells, catch each footfall on the blue deck and light the green tile on impact.\n\n## How Compound Decisions Wire a Habit Loop\n\n| Seconds | Picture |\n| --- | --- |\n| 0–3.6 | A first shove slips. The runner braces and pushes the clock across its track. |\n| 3.6–7 | Cut in on the same dial. At seven the bells swing and a signal leaves the socket. |\n| 7–10.4 | Track the runner as the blue chevrons light underfoot. |\n| 10.4–14 | The runner leaps into sunlight and lands on a smiling green tile. |\n| 14–20.4 | The three objects form a circuit. Each pass closes the switch faster and strengthens the line. |\n| 20.4–24 | Return to the trail. The alarm now sends the runner straight into stride. |\n\nIn landscape, follow the three cards from left to right and return underneath. In portrait, follow them clockwise from the top. The path length determines signal travel within each leg. Clicks, footfalls and the landing chime sit over bento_warm.\nMade for: Habit formation and behavioral science, Feedback loops and control systems. Core techniques: Canvas 2D vector cutouts, Two-link inverse kinematics, Three.js Bézier paths, Analytical springs, Multiplane parallax.",
  "texture": "clean",
  "kind": "flat",
  "order": 91,
  "station": "06-science-3d"
 },
 {
  "id": "pharma-moa-whiteboard",
  "title": "Pharmacology MOA Whiteboard",
  "category": "How Things Work & 3D Cutaways",
  "tagline": "Follow the marker from a stomach cutaway to the receptor where famotidine acts.",
  "channel": "Speed Pharmacology · 933K",
  "image": "/styles/pharma-moa-whiteboard.webp",
  "starterPrompt": "Explain drug mechanisms in 30 seconds",
  "mood": "Pharmacology MOA Whiteboard — Follow the marker from a stomach cutaway to the receptor where famotidine acts.",
  "palette": {
   "colors": [
    "#FFFFFF",
    "#131315",
    "#39B7F6",
    "#F3B4A7",
    "#247E55",
    "#8346B5",
    "#C82B39"
   ],
   "ink": "#131315",
   "paper": "#FFFFFF",
   "bg": "#FFFFFF"
  },
  "guide": "# 119 · Pharmacology MOA Whiteboard · 药理作用机制白板\n\nHow does famotidine work? In 24 seconds, a felt-tip marker follows a signal from the stomach wall to a single receptor. The viewer sees the same stomach again after the receptor is occupied.\n## Look and composition\n\nUse the Speed Pharmacology reference for the teaching board. Draw on pure white with a flat camera. A pink cutaway, a small chocolate-eating brain, a curved arrow and a dark sleeve give the viewer recognizable landmarks. Keep the anatomy lightly shaded. Reserve the brightest highlights and deepest shadows for the marker, hand and molecular model.\n\nThe Drug Chug reference informs the opening. Set a cyan wedge against the board, outline the diagonal in black and extend the bottom into a short tab. Alternate heavy white question words and a black mixed-case drug name. Remove the wedge when the explanation begins. The player supplies any letterboxing.\n\n| Ink or fill | Meaning |\n| --- | --- |\n| White #FFFFFF and near-black #131315 | Board, outlines, arrowheads and handwritten circles |\n| Cyan #39B7F6 and blue #0876B5 | Opening field and the drug that occupies the receptor |\n| Salmon #F3B4A7 and green #247E55 | Stomach wall and parietal cell |\n| Violet #8346B5 and gold #FFCA25 | H2 pocket and histamine |\n| Red #C82B39 | Inhibition bar, falling signal and final result |\n\nUse Arial Rounded MT Bold for the question and numbered statements. Use Chalkboard SE or Comic Sans MS for nearby labels. Keep labels horizontal, including those beside a rotated diagram. Draw labels through st.drawText so the stage measures each one. The blue key and gold sphere differ in shape as well as color.\n\n## Medical scope\n\nThe diagram simplifies a competitive interaction. The pocket and key indicate occupancy. The fluid level and proton cadence illustrate a relative change in secretion. They carry no dose, onset time or measured effect size. The ball-and-stick sketch shows histamine with hydrogens omitted.\n\nThe PEPCID prescribing information, section 12 describes competitive H2 inhibition and reduced gastric secretion. The Physiology of the Gastric Parietal Cell covers ECL cells, histamine signaling and the gastric proton pump.\nMade for: Drug mechanisms, Receptor pharmacology. Core techniques: Canvas organ cutaway, Marker-traced pathways, Receptor occupancy animation, Three.js molecular projection.",
  "texture": "clean",
  "kind": "flat",
  "order": 103,
  "station": "06-science-3d"
 },
 {
  "id": "structural-load-sketch",
  "title": "Structural Load Sketches",
  "category": "How Things Work & 3D Cutaways",
  "tagline": "Trace a load through a concrete section with force arrows, bending diagrams and a rotating cutaway.",
  "channel": "Structures Explained · 46K",
  "image": "/styles/structural-load-sketch.webp",
  "starterPrompt": "Explain civil engineering lectures in 30 seconds",
  "mood": "Structural Load Sketches — Trace a load through a concrete section with force arrows, bending diagrams and a rotating cutaway.",
  "palette": {
   "colors": [
    "#0B4067",
    "#1C618D",
    "#A6592E",
    "#D3D6D8",
    "#FF493C",
    "#FFE451",
    "#79F591"
   ],
   "ink": "#0B4067",
   "paper": "#FFE451",
   "bg": "#0B4067"
  },
  "guide": "# 127 · Structural Load Sketches / 建筑结构受力简图课堂\n\nA retaining wall stays in section while the lecturer changes the marks on the drawing. Keep the toe on the left, retained soil on the right and the same footing datum throughout.\n\n- Use fine cyan graph paper over a marine-blue wash. Keep the white block heading, engineering leaders and lecture captions directly on the sheet.\n- Cut a tapered, aggregate-flecked stem through bands of warm earth. Give the ground a thin green edge. Show the bent reinforcement against the cut face of a turning concrete model.\n- Draw lateral pressure in red, gravity in yellow and base resistance in green. Use dashed outlines for the original position or the selected soil volume. Show one failure at a time.\n- Place the secondary study under the heading in landscape. In portrait, set the heading on one line and move the study below the main section. Keep the spoken thought together at the foot of either composition.\n## 24 seconds at 30 fps\n\n| Seconds | Drawing action |\n| --- | --- |\n| 0–4 | Turn the cutaway and identify the stem, toe and heel. |\n| 4–8 | Trace the pressure triangle and locate its resultant one third of the height above the footing. |\n| 8–12 | Follow one depth across the stem, shear and moment diagrams. |\n| 12–16 | Slide the rigid section along its base, leaving a dashed witness line. |\n| 16–20 | Rotate about the toe and follow the lifting heel. |\n| 20–24 | Seat the backfill on the heel and trace its restoring moment. |\n\nThe classroom model assumes level, uniform dry granular fill with no surcharge. For a triangular stem load, the normalized magnitudes at depth fraction u are u² for shear and u³ for bending moment. The two displacements are exaggerated and independent. Reinforcement is schematic. Narration cues and Foley events live in the stage metadata.\nMade for: Civil engineering lectures, Structural mechanics exam review. Core techniques: Three.js orthographic projection, Canvas 2D section drafting, Seeded soil and aggregate, Shear and moment diagrams.",
  "texture": "paper",
  "kind": "paper",
  "order": 107,
  "station": "06-science-3d"
 },
 {
  "id": "nautical-diagram-cutaway",
  "title": "Nautical Engineering Cutaways",
  "category": "How Things Work & 3D Cutaways",
  "tagline": "Follow a trimaran from overhead to the waterline and see how a small float can right a leaning ship.",
  "channel": "Casual Navigation · 634K",
  "image": "/styles/nautical-diagram-cutaway.webp",
  "starterPrompt": "Explain ship design and naval architecture in 30 seconds",
  "mood": "Nautical Engineering Cutaways — Follow a trimaran from overhead to the waterline and see how a small float can right a leaning ship.",
  "palette": {
   "colors": [
    "#04224A",
    "#007ACE",
    "#67E5FF",
    "#F6FBFF",
    "#FF9827",
    "#FF303A",
    "#B5FF32"
   ],
   "ink": "#04224A",
   "paper": "#F6FBFF",
   "bg": "#04224A"
  },
  "guide": "# Nautical Engineering Cutaways · 航海工程矢量剖视图解\n\nA trimaran heels to one side. The water stays level, so the viewer can see the low float displace more water. Two equal arrows then show why the position of that force matters.\n## Art direction\n\n- Opening frame — Use the supplied Casual Navigation thumbnail as a composition reference. Set heavy italic orange and white type against a deep blue sea grid. Group a tug and a ferry under red slashes and pick out the trimaran in lime. The marks identify the three-hull design in the opening question.\n- Vessels — Loft hulls from stations along the keel. Use white deck caps, blue-grey plating, red underwater paint, dark wraparound glazing, railings, radar and twin vents. Reserve the silhouette glow for the opening.\n- Camera — Project with a Three.js orthographic matrix onto Canvas. Cut from a high bow view to plan, broadside and transverse sections. Let the camera drift gently. Hold the waterline horizontal as the ship rotates.\n- Diagram language — Keep labels upright with short leaders. Orange tracks the main hull and weight. Lime tracks the floats, upward force and horizontal lever arm. The cutaways and force comparison are schematic. Arrow lengths in the comparison are held equal to isolate distance.\n- Portrait — Put the hero above the two smaller vessels. Rotate the plan bow-down, pair the profile with its transverse section and stack the leverage comparison vertically. Keep captions in the lower safe area.\n\n## 24 seconds at 30 fps\n\n| Time (s) | Picture |\n| --- | --- |\n| 0–4 | Pick the three-hulled vessel from the fleet. |\n| 4–8 | Trace the center hull and two side floats through the deck. |\n| 8–12 | Peel back the shell, expose the engine room and mark the cut. |\n| 12–16 | Follow the immersed float and the increase in buoyancy. |\n| 16–20.5 | Move the same upward force farther from the roll axis. |\n| 20.5–24 | Return to the trimaran under way with three foam trails. |\n\nUse a calm explanatory read over editorial_pulse. Time the soft clicks, sonar ping and chimes to the drawing changes. The HTML supplies caption cues and procedural sound events. A recorded voice track can be aligned separately.\nMade for: Ship design and naval architecture, Buoyancy and stability lessons. Core techniques: Three.js orthographic projection, Canvas 2D hull lofts, Animated section planes, Buoyancy vectors.",
  "texture": "clean",
  "kind": "flat",
  "order": 109,
  "station": "06-science-3d"
 },
 {
  "id": "mindset-minimal-ink",
  "title": "Minimal Ink Mindset Essays",
  "category": "Mindset, Psychology & Books",
  "tagline": "A reader loses their place. A little red bell shows how to get it back.",
  "channel": "A Better Mind · 250K",
  "image": "/styles/mindset-minimal-ink.webp",
  "starterPrompt": "Explain attention and habit explainers in 30 seconds",
  "mood": "Minimal Ink Mindset Essays — A reader loses their place. A little red bell shows how to get it back.",
  "palette": {
   "colors": [
    "#30302F",
    "#FAF7EF",
    "#FF6461",
    "#B6B5AD",
    "#454542"
   ],
   "ink": "#30302F",
   "paper": "#FAF7EF",
   "bg": "#30302F"
  },
  "guide": "# Minimal Ink Mindset Essays · 极简思维哲理动画\n\nThe Noise Subtraction Principle follows a reader who loses their place after a single ping. Keep the book, bell and reader recognizable at every scale.\n## Drawing and type\n\nUse the flat charcoal field and generous empty space of A Better Mind. Lay warm white, round-ended strokes over a fixed paper grain. Leave a slight wobble in long contours. A change of eyebrow angle, the tilt of a head and the position of a hand should tell the story with the captions hidden.\n\nReserve coral for the interruption and the decision that resolves it. Carry that color into the route and the book’s ribbon. Pair large, uneven marker capitals with quieter sans setups and italic serif replies. Keep each thought in its own clear patch of charcoal.\nMade for: Attention and habit explainers, Everyday psychology stories. Core techniques: Canvas 2D ink contours and hand lettering, Three.js spatial thought orbits, Damped balance and pendulum motion, Seeded maze generation and route tracing.",
  "texture": "paper",
  "kind": "paper",
  "order": 121,
  "station": "07-courses-books"
 },
 {
  "id": "stick-qa-history",
  "title": "Stick-Figure History Q&A",
  "category": "Mindset, Psychology & Books",
  "tagline": "The Americans came for a port. France offered an entire territory.",
  "channel": "History Matters · 1.92M",
  "image": "/styles/stick-qa-history.webp",
  "starterPrompt": "Explain short history documentaries in 30 seconds",
  "mood": "Stick-Figure History Q&A — The Americans came for a port. France offered an entire territory.",
  "palette": {
   "colors": [
    "#507B9D",
    "#0B2B51",
    "#FFFCF1",
    "#D63245",
    "#F9C34D",
    "#17171D"
   ],
   "ink": "#17171D",
   "paper": "#FFFCF1",
   "bg": "#507B9D"
  },
  "guide": "# Stick-Figure History Q&A · 火柴人一问一答史\n\nWhy did France sell Louisiana? The American envoy brings a request small enough to fit in one hand. France replies with a map larger than he is. Hold the envoy's blank stare for a beat before his eyes widen.\n## Six cuts in 24 seconds\n\n| Time | Picture | Suggested dry read |\n| --- | --- | --- |\n| 0–4 s | Three little flags spring out of a tricolor France. The officer glances up. | Why did France sell Louisiana? |\n| 4–8 s | A ship passes the wharf as the envoy produces a small paper. | The Americans had their eye on the port of New Orleans. |\n| 8–12 s | A chain snaps against the Caribbean sunset. | The Haitian Revolution was wrecking Napoleon’s plans for an American empire. |\n| 12–16 s | Lightning reveals British sails. Let the cash line land late. | War with Britain loomed. Napoleon needed money. |\n| 16–20 s | The territory fills the gap between the two negotiators. A pin marks the port. | So France offered the entire territory. |\n| 20–24 s | Match cut from the territory to a money bag. Coins stack under it. | In 1803, the U.S. bought it for fifteen million dollars. |\n\nThe suggested read is a guide for recording. The demo supplies on-screen lettering and timed Foley events. Leave a pause after the offer and let the coins carry the last second over editorial_pulse.\n\n## Drawing and staging\n\nUse the supplied History Matters thumbnail as the main reference. A slate-blue field separates the white, ink-outlined question from a flag-colored coast. Give the officer a broad rectangular face, uneven curls, gold fringe and very little expression. Let one eye movement do the work of a speech. Reserve the turquoise lettering and lightning contrast from the OverSimplified reference for the threat of war.\n\n- Wide frame — hang the question over the officer’s head on the left. Leave the right half for France. At the negotiation, seat the visual joke between two standing figures.\n- Tall frame — stack the question, map and close-up. Raise the horizon independently of the dock. Break “THE WHOLE TERRITORY?!” after “WHOLE” and hang the territory above the negotiators.\n- Movement — keep the camera nearly still. Slide the whole figure, pivot the head, then change the eyes. The cloth in flag() uses Three.js vectors to project each stripe onto the same wave. Canvas draws the silhouettes, faces and type.\nMade for: Short history documentaries, Map-based explainers. Core techniques: Canvas 2D jointed cutouts, Three.js cloth projection, Tricolor silhouette maps, Deterministic pose timing.",
  "texture": "paper",
  "kind": "paper",
  "order": 122,
  "station": "07-courses-books"
 },
 {
  "id": "illustrated-civilization-story",
  "title": "Hand-Drawn Chalkboard History",
  "category": "Mindset, Psychology & Books",
  "tagline": "A raised eyebrow, a clay impression and a question the Indus Valley left us.",
  "channel": "Odd Compass · 412K",
  "image": "/styles/illustrated-civilization-story.webp",
  "starterPrompt": "Explain illustrated history in 30 seconds",
  "mood": "Hand-Drawn Chalkboard History — A raised eyebrow, a clay impression and a question the Indus Valley left us.",
  "palette": {
   "colors": [
    "#232726",
    "#242328",
    "#DCDCDC",
    "#171219",
    "#F3C441",
    "#E6C68B",
    "#BD2A3A",
    "#27728B",
    "#614B78"
   ],
   "ink": "#171219",
   "paper": "#DCDCDC",
   "bg": "#232726"
  },
  "guide": "# Dark-Grid Expressive Hand-Drawn History / 深色网格手绘插画与历史幽默叙事\n\nCan You Read This Seal? gives three illustrated characters a stamp and a deceptively easy assignment. They can name the bull. Can they read the signs above it?\n\nThe supplied Odd Compass in-video frames guide the drawing, framing and lettering. The reference video supplies the Indus Valley setting. The dialogue, cast, costumes and seal design are original illustrations. The date sets the scene approximately. The signs are illustrative and the exchange is fictional. For the archaeological context, see the Met’s discussion of Indus seals and their inscriptions.\n## Drawing the next story\n\n- Use near-black ink #171219 for the contours. Draw long contours at roughly twice the weight of the eyelids, finger joints, folds and hatching. Keep faces angular, fit shadows to cheekbones and overlap the arms and costume layers. Use flat cut shadows and a few narrow highlights.\n- Start with the bowed grid on #232726. Dim it over #242328 behind the opening collage. Use pale fibrous stock near #DCDCDC for a comic aside. Carry red #BD2A3A, blue #27728B and violet #614B78 through cloth, symbols and jewelry. Reserve yellow #F3C441 for a command or connection.\n- Set the date in heavy slab serif, underline once and tuck the place name into a black strip. Use a pointed speech balloon for a short aside. Fit every phrase through word() and st.drawText. The type stack begins with Superclarendon and Rockwell, with Georgia and generic serif fallbacks.\n- Keep the same prop drawing in the hand, the close-up and the impression. Change signs() and bull() once. The clay mirrors the entire carved face. Three.js supplies the orthographic rotation basis for stone(). Canvas draws the inked surfaces.\n- Animate the glance, brow, head tilt and wrist separately in pose(). Time them to the joke. Cut on changes of subject and let the viewer read the reaction. Keep texture seeds fixed so a paused frame remains stable.\nMade for: Illustrated history, Archaeology explainers. Core techniques: Canvas 2D ink paths, Articulated cutouts, Seeded paper grain, Three.js orthographic seal projection.",
  "texture": "paper",
  "kind": "paper",
  "order": 123,
  "station": "07-courses-books"
 },
 {
  "id": "domain-knowledge-poster",
  "title": "Subject Map & Knowledge Poster",
  "category": "Mindset, Psychology & Books",
  "tagline": "Follow a falling apple, a curved grid and a photon across one hand-lettered map of physics.",
  "channel": "Domain of Science · 1.67M",
  "image": "/styles/domain-knowledge-poster.webp",
  "starterPrompt": "Explain subject overviews in 30 seconds",
  "mood": "Subject Map & Knowledge Poster — Follow a falling apple, a curved grid and a photon across one hand-lettered map of physics.",
  "palette": {
   "colors": [
    "#FFBDA8",
    "#A9D9EF",
    "#DAADE2",
    "#ACD488",
    "#FFF6DD",
    "#211B23"
   ],
   "ink": "#211B23",
   "paper": "#FFF6DD",
   "bg": "#FFBDA8"
  },
  "guide": "# Domain Knowledge Poster · 学科全景知识海报\n\nFollow three landmarks on a single illustrated sheet. An apple drops beside a tree, Earth rounds a dip in a coordinate grid, and a photon travels away from an atom. The camera returns to the whole sheet with three circled equations and a red line joining the branches.\n\nThe visual reference is the supplied thumbnail for The Map of Physics by @DomainofScience. The demo draws its own lettering, coastlines, diagrams and paper texture. The diagrams are mnemonic illustrations. The atomic orbits and gravity well are schematic.\n## Directing the 24 seconds\n\n| Time | Camera and ink |\n| --- | --- |\n| 0–2.55 s | Hold the white felt-tip title on dimmed paper. Let the map enlarge slightly as the ink clears. |\n| 2.55–7.90 s | Push into the peach region. Follow the falling apple and circle F = ma at 5.2 s. |\n| 7.90–13.50 s | Trace the first dotted crossing to the blue region. Earth passes the Sun. Circle E = mc² at 10.6 s. |\n| 13.50–19.70 s | Follow the second crossing to the violet region. Electrons pass behind and in front of the nucleus. Circle E = hf at 16.4 s. |\n| 19.70–24 s | Pull back until all three equations and both crossings are visible. Let the last two seconds settle on the map. |\n\nUse the editorial_pulse bed with the stage's paper flips and quiet whooshes at camera departures. Align marker sounds with the first stroke of each circle.\n\n## Drawing the sheet\n\n- Start with peach, sky blue and lilac land masses on a leaf-green ground. Use near-black coastlines, a cream cloud for philosophy and a mauve coast for open questions. Keep the grain fixed to the paper.\n- Give each branch one large moving demonstration, four smaller sketches with narrow inked labels and a cream equation slip. Keep the red pencil marks after leaving a branch so the final view records the journey.\n- Draw headings from the rounded capital strokes in alphabet. Vary baseline, angle and pen width slightly. Reserve white for the cover. The opening holds THE MAP / OF / PHYSICS across the wide sheet and splits THE and MAP into separate lines on a phone.\n- Use the broad reference composition across 1920 × 1080. In 1080 × 1920, stagger the three regions down the page. Keep the drawings in proportion and place the spare diagrams in the outer bends.\nMade for: Subject overviews, Illustrated book summaries. Core techniques: Hand-drawn vector lettering, Seeded paper grain, Three.js orbital projection, Continuous map camera.",
  "texture": "paper",
  "kind": "paper",
  "order": 124,
  "station": "07-courses-books"
 },
 {
  "id": "cgpgrey-stick-logic",
  "title": "Monochrome Stick-Figure Logic",
  "category": "Mindset, Psychology & Books",
  "tagline": "Nine pirates, three candidates and a single very important hat.",
  "channel": "CGP Grey · 6.7M",
  "image": "/styles/cgpgrey-stick-logic.webp",
  "starterPrompt": "Explain voting systems in 30 seconds",
  "mood": "Monochrome Stick-Figure Logic — Nine pirates, three candidates and a single very important hat.",
  "palette": {
   "colors": [
    "#050505",
    "#D4D4D4",
    "#B4B4B4",
    "#393F49",
    "#487EA4",
    "#6C8F59",
    "#183998",
    "#C21223",
    "#087458",
    "#F9CE49"
   ],
   "ink": "#050505",
   "paper": "#D4D4D4",
   "bg": "#050505"
  },
  "guide": "# CGP Grey Monochrome Stick Logic · CGP Grey 极简黑白火柴人逻辑动画\n\nWho Gets the Hat? is a 24-second, 30 fps explanation of plurality voting. Nine pirates choose between three candidates. Four votes win the hat even though five pirates preferred somebody else. The new captain's first order gives the losing candidates a job.\n\nThe visual reference is the supplied six-frame in-video sheet from CGP Grey. The story and vector drawings are original. The full frame is the stage in each format. The black strips separating the reference thumbnails stay out of the picture.\n## Drawing the cast\n\n- Start at the centre of the head. Draw a flat #D4D4D4 oval with radii 61 and 48, an 11-unit #050505 outline, two oval eyes and one mouth stroke. Place the shoulders at 64, belt at 146 and feet at 231. Use the same line weight and round caps on limbs. Bend arms at one elbow.\n- Change an expression with a single move. Shift both eyes toward the prize, tip one eyebrow, open the mouth or hold a straight line while the other characters react. Leave the eyes visible under the brim.\n- Keep one identifier when a costume changes. Blue wears a circle on a sash, red a triangle, green a diamond on a skirt. Repeat these marks in white on the ballot papers. The feathered tricorn can then replace the blue cap without changing the winner's identity.\n- Save the fine lines for the objects that explain the story. The prize gets gold braid, a skull and a red feather. The boat gets rope ladders, iron hoops, oar pins and brass portholes. The figures need no modelling or cast shadows.\n\n## Colour and lettering\n\n| Element | Treatment |\n| --- | --- |\n| Deck | Cloud silhouettes on a blue sky fading to pale cyan at a straight #487EA4 sea horizon. Dark brown planks and a continuous rail establish the floor. |\n| Voting field | Sampled moss green #6C8F59 with sparse seeded grass strokes. |\n| Count | Sampled neutral grey #B4B4B4. White edges separate overlapping ballots. Match each numeral to the paper beneath it. |\n| Objection | Slate #393F49 with a narrow pale keyline behind the black limbs. Keep the arrow clear of the faces. |\n| Identifiers | Blue #183998, red #C21223, green #087458. Reserve #F9CE49 for trim. |\n\nUse a faint, stationary grain across the cels. Set dialogue in mixed-case bold Comic Sans MS with Chalkboard SE and local sans-serif fallbacks\nMade for: Voting systems, Game theory. Core techniques: Canvas 2D, Articulated stick figures, Seeded paper texture, Hard cuts and camera punches.",
  "texture": "paper",
  "kind": "paper",
  "order": 125,
  "station": "07-courses-books"
 },
 {
  "id": "schooloflife-vintage-collage",
  "title": "Vintage Paper-Collage Essay",
  "category": "Mindset, Psychology & Books",
  "tagline": "Six paper portraits, two quiet people and a record that keeps skipping.",
  "channel": "The School of Life · 9.82M",
  "image": "/styles/schooloflife-vintage-collage.webp",
  "starterPrompt": "Explain dating and attachment in 30 seconds",
  "mood": "Vintage Paper-Collage Essay — Six paper portraits, two quiet people and a record that keeps skipping.",
  "palette": {
   "colors": [
    "#CE9E54",
    "#F8D5B5",
    "#8C4845",
    "#8A6F42",
    "#60493B",
    "#C8ACDD",
    "#F74F0E",
    "#13E3CB",
    "#0F0E0D",
    "#FCFCFC"
   ],
   "ink": "#0F0E0D",
   "paper": "#FCFCFC",
   "bg": "#CE9E54"
  },
  "guide": "# The School of Life Vintage Paper Collage\n\n人生学校复古黄色纸面拼贴哲学风 · 07-courses-books\n\nWhy them? Six people look out from a paper album. Two of them sit at opposite ends of a sofa. A skipping record gives their silence a rhythm. When we return to the room, one small sentence changes what their hands do.\n\nThe visual reference is the supplied six-frame sheet from The School of Life. The dating reference is Why We Don’t Have Much Choice in Dating (Despite the Apps). The cast, poses, dialogue and timing in this demo are original.\n## Illustration\n\n- People and rooms use mustard #CE9E54, peach paper #F8D5B5, oxblood #8C4845, olive brown #8A6F42 and cocoa #60493B. Use lavender #C8ACDD for soft furnishings and vermilion #F74F0E for faces and hands. A short shadow falls down and right. Leave the outer edges uninked.\n- The thought sequence uses turquoise #13E3CB, ink #0F0E0D and white #FCFCFC. Let the outline miss the fill by a few pixels. Break long pen strokes. Keep the question marks and musical notes irregular.\n- Type pairs bold Georgia with small, slightly tilted hand-lettered names. Put the main phrase directly on a clear patch of paper. Use the italic cut for the second half of the record title.\n- Texture comes from a seeded sheet of fibres and the rough edges of individual pieces. Keep the grain fixed when the figures move. Three.js samples the curved outlines. Canvas 2D paints the layers in order.\nMade for: Dating and attachment, Philosophical questions. Core techniques: Seeded paper grain, Cut-paper puppets, Two-colour ink animation, Match cuts.",
  "texture": "paper",
  "kind": "paper",
  "order": 126,
  "station": "07-courses-books"
 },
 {
  "id": "swiss-kinetic",
  "title": "Swiss Grid Typography",
  "category": "Cinematic Essays & Visual Craft",
  "tagline": "Exposed modular grid rules, International Orange slabs, and counter-sliding grotesk bands.",
  "channel": "",
  "image": "/styles/swiss-kinetic.webp",
  "starterPrompt": "Explain design system & typography manifestos in 30 seconds",
  "mood": "Swiss Grid Typography — Exposed modular grid rules, International Orange slabs, and counter-sliding grotesk bands.",
  "palette": {
   "colors": [
    "#F4F1EA",
    "#0D0D0D",
    "#FF3B00",
    "#2563EB",
    "#78716C"
   ],
   "ink": "#0D0D0D",
   "paper": "#F4F1EA",
   "bg": "#F4F1EA"
  },
  "guide": "# 42 · Müller-Brockmann Brutalist Type Poster (swiss-kinetic)\n## Visual DNA & Editorial Purpose\nRooted in the 1950s Zurich International Typographic Style pioneered by Josef Müller-Brockmann,\nArmin Hofmann, and Karl Gerstner, swiss-kinetic turns structural arguments and design manifestos\ninto kinetic museum posters. Every block, rule, and headline snaps to a visible mathematical column\ngrid over warm exhibition paper (#F4F1EA), pairing stark #0D0D0D neo-grotesk letterforms with\nbold International Orange (#FF3B00) and Zurich Cobalt (#2563EB) constructivist slabs.\n\n## Assigned Palette & Print Materiality\n- Swiss Museum Paper (#F4F1EA):\n  Warm archival cotton stock rendered with subtle paper fibers (drawPaperBackground).\n- Grotesk Press Black (#0D0D0D):\n  Heavy 3px–3.5px baseline rules, flush-left neo-grotesk headlines, and structural ink blocks.\n- International Orange (#FF3B00):\n  Primary asymmetric focal slabs, kinetic highlight bands, and active ratio callouts.\n- Zurich Cobalt (#2563EB):\n  Proportional Fibonacci circles, counter-sliding typographic bands, and harmonic diagonal bars.\n- Drafting Stone (#78716C):\n  Visible 12-column / 6-column modular grid hairlines and archival museum folio headers.\nMade for: Design system & typography manifestos, Architecture, brand identity & product principles. Core techniques: Modular Column Grid, Counter-Sliding Type, Signal-to-Ink Matrix, Diagonal Rhythm.",
  "texture": "paper",
  "kind": "paper",
  "order": 128,
  "station": "08-creative-brand"
 },
 {
  "id": "teded-editorial-cutout",
  "title": "Storybook Paper-Cut Animation",
  "category": "Cinematic Essays & Visual Craft",
  "tagline": "A breeze turns a dandelion's white filaments into a tiny traveler's parachute.",
  "channel": "TED-Ed · 21M",
  "image": "/styles/teded-editorial-cutout.webp",
  "starterPrompt": "Explain natural history in 30 seconds",
  "mood": "Storybook Paper-Cut Animation — A breeze turns a dandelion's white filaments into a tiny traveler's parachute.",
  "palette": {
   "colors": [
    "#86AEA2",
    "#5FB7A5",
    "#A5AF9D",
    "#5C6D45",
    "#F4AC9C",
    "#D76343",
    "#B5DAE3",
    "#DACD7E",
    "#F3AF45",
    "#272849",
    "#321F19"
   ],
   "ink": "#321F19",
   "paper": "#B5DAE3",
   "bg": "#86AEA2"
  },
  "guide": "# TED-Ed Rich Editorial Cutout Animation\n## TED-Ed 艺术感扁平插画与纸艺剧场\n\nA One-Way Ticket on the Wind follows a dandelion seed with a suitcase. A gardener blows on the flower. Its white filaments spread into a striped parachute, carry the traveler past a swallow and fold back into a tuft beside a snail. The change of scale lets us see what makes the seed such a good passenger.\n\n## Drawing from the reference\n\nThe six supplied TED-Ed frames range from a sea-green miniature landscape to a peach stage, a quiet orchard and a yellow meadow. The common features are fine irregular contours, expressive profiles, flat pigment and long areas of uninterrupted color. Black strips around the source stills belong to the framing. The painting fills the stage in both formats.\n\n| Scene element | Paint | Handling |\n| --- | --- | --- |\n| Orchard | #A5AF9D #5C6D45 | Sage air, overlapping olive crowns, one blue coat |\n| Seed close-up | #86AEA2 #5FB7A5 | Celadon wash, teal body, cream filaments |\n| Village | #F4AC9C #D76343 | Peach sky and terracotta contours behind the traveler |\n| Swallow | #B5DAE3 #272849 | Powder-blue sky with a midnight-indigo silhouette |\n| Landing | #DACD7E #F3AF45 | Straw yellow, amber flower centers, cool foreground leaves |\n\nThe swatches are representative of the stills. Indigo and amber accents carry the warm and cool contrast across cuts. Shade the cheek, wing or jacket with a second cut shape. Keep perspective legible with differences in scale, value and travel speed. Reserve the darkest lines for eyes, hands and moving joints. The paper texture uses fixed noise at three scales plus short fibers. It stays stationary as the camera moves.\n\nTypography follows the wordless frames. Character gestures and the striped canopy carry the explanation. The demo contains no visible text. If adapting it for a labeled lesson, keep a single short phrase in open sky with st.drawText, measure it inside st.safe and recheck both layouts.\nMade for: Natural history, Wordless science stories. Core techniques: Canvas 2D, Articulated cutouts, Seeded paper grain, Multiplane parallax, Bézier flight paths.",
  "texture": "paper",
  "kind": "paper",
  "order": 131,
  "station": "08-creative-brand"
 }
];

export const DEFAULT_STYLE_ID = 'teded-editorial-cutout';
