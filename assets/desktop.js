/* Nicholas Ong — desktop content: extra notes, files, trash, processes, secrets,
   bee chatter, music. Data only, no logic. Text is rendered escaped (plain text). */
window.NIKKO_DESKTOP = {
  /* cabbage figures come from the sauerkraut essay: 800 W ≈ 56,000 cabbages ≈ 62,000 kg */
  cabbagesPerWatt: 70, kgPerCabbage: 62000 / 56000,

  notes: [
    { id: "bees", title: "screenplay ideas (original)", when: "Pinned", from: "NIKKO_NOTES" },
    { id: "cabbage", title: "cabbage math", when: "Pinned",
      body: "cabbage math\n\n1 space heater = 800 W\n800 W of fermenting cabbage = 62,000 kg\n62,000 kg ≈ 56,000 cabbages\n\n→ 70 cabbages per watt (CPW)\n\nfollow-ups\n  – is there an R-value for coleslaw\n  – ask landlord about floor loading\n  – try it: open Spotlight, type “60 W”" },
    { id: "bessel", title: "why drums sound like drums", when: "Pinned",
      body: "why drums sound like drums\n\na string's overtones are whole numbers: 1, 2, 3, 4\na circular drum's are zeros of Bessel functions:\n\n  (0,1)  1.000\n  (1,1)  1.594\n  (2,1)  2.136\n  (0,2)  2.296\n  (3,1)  2.653\n  (1,2)  2.918\n\nnot whole numbers → no clear pitch → “thud”\n\nthe Bessel widget on the desktop solves this live. hit it.\nthe Music app has a song built out of these ratios. sorry.\n\n(there is a children's book about this. of course there is.)" },
    { id: "keys", title: "how to use this computer", when: "Pinned",
      body: "how to use this computer\n\n⌘K        Spotlight (also: / )\n⌘1 – ⌘7   About … Notes\nF3        Mission Control\nF4        Launchpad\nEsc       put the front window away\nspace     Quick Look, in Finder\n\ndrag a window to a screen edge to tile it\nright-click the desktop, the Dock, or a widget\nhold ⇧ while minimizing. trust me.\n\nthere are secrets. Help → Secrets keeps score." }
  ],

  /* ~/Downloads and other loose files. text opens in Quick Look */
  files: {
    Downloads: [
      { name: "cabbage_model_FINAL_v7_actually_final.csv", icon: "📊",
        text: "watts,cabbages,kg,landlord_mood\n1,70,78,fine\n60,4200,4650,curious\n800,56000,62000,typing…\n1500,105000,116250,has left the chat" },
      { name: "are_bees_product_managers.txt", icon: "🐝",
        text: "ARE BEES PRODUCT MANAGERS\n\nEvidence for:\n- go outside, talk to flowers, bring back requirements\n- communicate priorities by dancing\n- no direct authority over other bees\n- everything is a hexagon (framework)\n\nEvidence against:\n- actually ship honey" },
      { name: "sourdough_kubernetes.yaml", icon: "🍞",
        text: "apiVersion: bread/v1\nkind: Loaf\nmetadata:\n  name: no-knead\nspec:\n  replicas: 2\n  strategy:\n    type: RollingUpdate      # fold, don't knead\n  containers:\n    - name: yeast\n      image: starter:latest   # never pin your starter\n      readinessProbe:\n        initialDelaySeconds: 64800   # 18 hours. leave it alone." },
      { name: "bagpipe_neighbors_petition.txt", icon: "📜",
        text: "PETITION\n\nWe, the residents, respectfully request that the\n“interactive explainer” be explained more quietly.\n\nSigned,\nUnits 4A, 4B, 4C, 5A, 5B, 5C, and the building across the street" }
    ],
    Desktop: [
      { name: "todo.txt", icon: "📝",
        text: "[x] boil water (coal)\n[x] boil water (nuclear)\n[x] boil water (gas)\n[ ] is it all just boiling water\n[x] write essay: it is all just boiling water" }
    ]
  },

  trash: [
    { name: "roadmap_v1.pptx", icon: "🗺️", text: "Q1: ship\nQ2: ship\nQ3: ship\nQ4: re-org" },
    { name: "roadmap_v2_FINAL.pptx", icon: "🗺️", text: "Q1: re-org\nQ2: discovery\nQ3: discovery (cont.)\nQ4: align on alignment" },
    { name: "vector_database.db", icon: "🧮", text: "similarity search results for: \"relevant document\"\n\n0.9912  a different document\n0.9907  a different document, but blue\n0.9899  the right document (not returned, top_k=2)" },
    { name: "perpetual_motion_patent_draft.pdf", icon: "♾️", text: "Claim 1. A machine that —\n\n[examiner's note: no]" },
    { name: "standup_notes_2h14m.txt", icon: "🧍", text: "quick sync to align before the sync" }
  ],

  /* Activity Monitor: name, user, base CPU %, memory, what happens if you quit it */
  processes: [
    ["coding-agent --autonomous", "nikko", 31, "18.0 GB", "The agent has opened a pull request to re-open itself."],
    ["kafka-streams", "nikko", 14, "9.4 GB", "Quit. Every event since then is still in the log. That is the point of the log."],
    ["exabyte-migrator", "root", 22, "1.2 EB", "You can't quit a 1.2-exabyte copy. You can only be told it has 4 minutes remaining."],
    ["cabbage-fermenter", "nikko", 0.8, "62,000 kg", "Quit. The room is now 0.0143 watts colder per cabbage."],
    ["plasma-confinement", "root", 9, "150 M°C", "Quitting this one seemed unwise, so it was moved to the Trash instead."],
    ["turbine-spool", "root", 12, "640 MB", "Spooling down. Please keep hands inside the browser."],
    ["bessel-solver", "nikko", 4, "J₀(x)", "Quit. All drums are now rectangular."],
    ["ice-battery-chiller", "_hvac", 6, "−3 °C", "Quit. Relaunched automatically because it's off-peak and ice is free-ish."],
    ["bagpiped", "_audio", 3, "476 Hz", "Quit. The neighbors have sent a card."],
    ["haptic-feedback", "nikko", 2, "2 DOF", "Quit. You will feel this one."],
    ["objection-daemon", "_court", 1, "12 MB", "Sustained."],
    ["bee", "barry", 5, "1 bee", "You can't quit bee. bee must be allowed to leave on its own."],
    ["WindowServer", "_window", 7, "just CSS", "WindowServer is a style sheet. It cannot die."],
    ["kernel_task", "root", 2, "42 KB", "No."]
  ],

  bee: [
    "bzz. (nice cursor)",
    "I don't have a manager. I have a queen. Different.",
    "The waggle dance is just pub/sub with better footwork.",
    "According to all known laws of CSS, I should not be able to fly.",
    "Try dragging the sun in the Solar widget. I did. I was late for work.",
    "800 watts is 56,000 cabbages. I counted. I'm a bee, I had time.",
    "My OKR this quarter is one (1) teaspoon of honey.",
    "Hexagons are the bestagons. That's the whole roadmap.",
    "Have you tried right-clicking things? Humans love right-clicking things.",
    "He wrote a children's book about Bessel functions. Children! Bessel!"
  ],

  tracks: [
    { id: "grace", title: "Amazing Grace", by: "Bagpipe synth · traditional", art: "🎶", tint: "history", bpm: 72 },
    { id: "brave", title: "Scotland the Brave", by: "Bagpipe synth · traditional", art: "🏴󠁧󠁢󠁳󠁣󠁴󠁿", tint: "pref", bpm: 116 },
    { id: "lofi", title: "lofi drones to evaluate LLMs to", by: "Generated live in your browser", art: "🌧️", tint: "code", bpm: 74 },
    { id: "bessel", title: "Eigenmodes of a Circular Drum", by: "Tuned to the zeros of Jₘ", art: "🥁", tint: "brand", bpm: 88 },
    { id: "fridge", title: "Why I Love My Fridge (60 Hz Mix)", by: "Compressor, solo", art: "🧊", tint: "shelf", bpm: 60 }
  ],

  /* Help → Secrets. hint is shown until found */
  secrets: [
    { id: "bee",       icon: "🐝", name: "Beekeeper",             hint: "Someone small lives here. Say hi." },
    { id: "swarm",     icon: "📁", name: "Told You Not To",       hint: "A folder on the desktop has clear instructions." },
    { id: "timelord",  icon: "🌇", name: "Time Lord",             hint: "The sun in the Solar widget looks draggable." },
    { id: "drum",      icon: "🥁", name: "Eigenvalued Customer",  hint: "Hit every mode on the Bessel drum." },
    { id: "cpw",       icon: "🥬", name: "Cabbages per Watt",     hint: "Ask Spotlight about your wattage." },
    { id: "slowmo",    icon: "🧞", name: "Slow Genie",            hint: "Shift changes how windows leave. On a phone, hold the home bar." },
    { id: "toast",     icon: "🍞", name: "After Dark",            hint: "Stop touching the computer for a while." },
    { id: "hire",      icon: "🤝", name: "Superuser",             hint: "In Terminal, some requests need sudo." },
    { id: "vim",       icon: "🚪", name: "Escaped vim",           hint: "Enter vim. The secret is leaving." },
    { id: "panic",     icon: "💥", name: "Read the Man Page",     hint: "There is one Terminal command everyone warns you about." },
    { id: "objection", icon: "⚖️", name: "Sustained",             hint: "Type what a lawyer shouts. Spotlight listens too." },
    { id: "cabbage",   icon: "🌧️", name: "Slaw & Order",          hint: "Type the site's official vegetable. Spotlight will do." },
    { id: "konami",    icon: "✈️", name: "Turbine Mode",          hint: "↑ ↑ ↓ ↓ … you know the rest. No arrow keys? Tell Spotlight uuddlrlrba." },
    { id: "fridge",    icon: "🧊", name: "Fridge Enjoyer",        hint: "One track in Music is mostly compressor." }
  ]
};
