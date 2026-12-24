/* Nicholas Ong — desktop content: processes, secrets,
   the note, the tune. Data only, no logic. Text is rendered escaped (plain text). */
window.NIKKO_DESKTOP = {
  /* cabbage figures come from the sauerkraut essay: 800 W ≈ 56,000 cabbages ≈ 62,000 kg */
  cabbagesPerWatt: 70, kgPerCabbage: 62000 / 56000,

  /* the one note in Notes; its text is assets/notes.js */
  note: { title: "screenplay ideas (original)", when: "Pinned", from: "NIKKO_NOTES" },

  /* Help → How to Use This Computer, and the welcome notification */
  help: "⌘K        Spotlight (also: / )\n⌘1 – ⌘6   About … Notes\nF3        Mission Control\nF4        Launchpad\nEsc       put the front window away\nspace     Quick Look, in Finder\n\ndrag a window to a screen edge to tile it\nright-click the desktop or the Dock\nhold ⇧ while minimizing. trust me.\n\nthere are secrets. Help → Secrets keeps score.",

  /* Activity Monitor: name, user, base CPU %, memory, what happens if you quit it */
  processes: [
    ["coding-agent --autonomous", "nikko", 31, "18.0 GB", "The agent has opened a pull request to re-open itself."],
    ["kafka-streams", "nikko", 14, "9.4 GB", "Quit. Every event since then is still in the log. That is the point of the log."],
    ["exabyte-migrator", "root", 22, "1.2 EB", "You can't quit a 1.2-exabyte copy. You can only be told it has 4 minutes remaining."],
    ["cabbage-fermenter", "nikko", 0.8, "62,000 kg", "Quit. The room is now 0.0143 watts colder per cabbage."],
    ["plasma-confinement", "root", 9, "150 M°C", "Quitting this one seemed unwise, so it was politely ignored."],
    ["turbine-spool", "root", 12, "640 MB", "Spooling down. Please keep hands inside the browser."],
    ["bessel-solver", "nikko", 4, "J₀(x)", "Quit. All drums are now rectangular."],
    ["ice-battery-chiller", "_hvac", 6, "−3 °C", "Quit. Relaunched automatically because it's off-peak and ice is free-ish."],
    ["bagpiped", "_audio", 3, "476 Hz", "Quit. The neighbors have sent a card."],
    ["haptic-feedback", "nikko", 2, "2 DOF", "Quit. You will feel this one."],
    ["objection-daemon", "_court", 1, "12 MB", "Sustained."],
    ["WindowServer", "_window", 7, "just CSS", "WindowServer is a style sheet. It cannot die."],
    ["kernel_task", "root", 2, "42 KB", "No."]
  ],

  /* Music plays one tune */
  track: { title: "Amazing Grace", by: "Bagpipe synth · traditional" },

  /* Help → Secrets. hint is shown until found */
  secrets: [
    { id: "swarm",     icon: "📁", name: "Told You Not To",       hint: "A folder on the desktop has clear instructions." },
    { id: "timelord",  icon: "🌇", name: "Time Lord",             hint: "The sun in the Solar widget looks draggable." },
    { id: "cpw",       icon: "🥬", name: "Cabbages per Watt",     hint: "Ask Spotlight about your wattage." },
    { id: "slowmo",    icon: "🧞", name: "Slow Genie",            hint: "Shift changes how windows leave. On a phone, hold the home bar." },
    { id: "toast",     icon: "🍞", name: "After Dark",            hint: "Stop touching the computer for a while." },
    { id: "hire",      icon: "🤝", name: "Superuser",             hint: "In Terminal, some requests need sudo." },
    { id: "vim",       icon: "🚪", name: "Escaped vim",           hint: "Enter vim. The secret is leaving." },
    { id: "panic",     icon: "💥", name: "Read the Man Page",     hint: "There is one Terminal command everyone warns you about." },
    { id: "objection", icon: "⚖️", name: "Sustained",             hint: "Type what a lawyer shouts. Spotlight listens too." },
    { id: "cabbage",   icon: "🌧️", name: "Slaw & Order",          hint: "Type this site's official vegetable. Spotlight will do." },
    { id: "konami",    icon: "✈️", name: "Turbine Mode",          hint: "↑ ↑ ↓ ↓ … you know the rest. No arrow keys? Tell Spotlight uuddlrlrba." }
  ]
};
