/* Nicholas Ong — portfolio content catalog. Data only, no logic.
   Rendered by the Experience window (searchable role explorer).
   mark: CSS background values that crop the logo's symbol into a square tile (its colour also backs the full logo).
   icon: optional square image to use for the tile instead of the crop. */
window.NIKKO_PORTFOLIO_CATALOG = {
  locales: {
    "en-US": {
      groups: [
        {
          id: "ai",
          title: "AI & Data Platforms",
          features: [
            {
              id: "capone",
              title: "Group Product Manager, AI & Data Platforms",
              company: "Capital One",
              period: "Jan 2025 – Present",
              energy: "18K+ engineers · autonomous coding agents",
              badge: "Current",
              symbol: "\u{1F916}",
              logo: "assets/c1.png",
              icon: "assets/c1-icon.png",
              mark: "#014a77",
              summary: "Building autonomous coding agents and AI-native data infrastructure for 18K+ software engineers at the largest credit card issuer in the U.S.",
              notes: [
                "Building *autonomous coding agents* for *18K+ software engineers*, including agent memory and the agentic developer experiences around them.",
                "Developed *AI-native data infrastructure* that enables autonomous analytical workflows, leading a *1.2 exabyte* migration across tens of thousands of datasets into AI-ready cloud storage.",
                "Designed and scaled *event-driven streaming platforms* powering the largest credit card issuer in the U.S.",
                "Focused on AI-ready cloud data infrastructure: *Kafka* streaming architecture, *Snowflake + Databricks* lakehouse patterns, and data governance & observability.",
                "Built and led a cross-functional product, engineering, and ML org; adoption of the AI tooling saved *820K engineering hours* within three months of launch."
              ]
            }
          ]
        },
        {
          id: "ventures",
          title: "Venture-Backed Products",
          features: [
            {
              id: "docugami",
              title: "Senior Product Manager, Unstructured Data",
              company: "Docugami \u00B7 Document AI",
              period: "Jun 2022 – Jan 2025",
              energy: "Unstructured documents → knowledge graphs",
              symbol: "\u{1F578}\uFE0F",
              logo: "assets/docugami.png",
              mark: "#fff 49.1% 30.4% / 173% auto",
              summary: "Training vision-language models to turn long-form, unstructured business documents into semantically-informed knowledge graphs.",
              notes: [
                "Trained *vision-language models* to generate semantically-informed *knowledge graphs* from long-form, unstructured business documents.",
                "Built *LLM-based knowledge extraction* capabilities that pull valuable business insights out of paragraphs and into structured databases.",
                "Shipped across a production B2B SaaS stack spanning *ONNX, TensorRT, Redis, and LangChain*."
              ]
            },
            {
              id: "haply",
              title: "Product Manager, Simulation & Robotics",
              company: "Haply Robotics",
              period: "Jan 2020 – Jun 2022",
              energy: "Haptic robotics · patented",
              symbol: "\u{1F9BE}",
              logo: "assets/haply.png",
              mark: "#fff 7.8% 64.7% / 348% auto",
              summary: "Bringing human touch to the virtual world through haptic robotic interfaces for surgical simulation and manual-skills training.",
              notes: [
                "Partnered with developers, researchers, and customers on *Inverse3*, a haptic robotics device enabling immersive *VR/AR surgical training*, designing intuitive human-computer experiences for surgical simulation and manual-skills training.",
                "Defined and shipped the developer-facing *SDK and API*, enabling third-party platform integrations and an extensible ecosystem for surgical simulation content.",
                "Awarded a *patent* for haptic robotics for AR/VR."
              ]
            }
          ]
        },
        {
          id: "foundations",
          title: "Engineering Foundations",
          features: [
            {
              id: "mcgill",
              title: "Mechanical Engineering Researcher",
              company: "McGill University",
              period: "2020 – 2021",
              energy: "Vibration mechanics research",
              symbol: "\u{1F393}",
              logo: "assets/mcgill.png",
              mark: "#fff 8.6% 49.9% / 414% auto",
              summary: "Advanced research in vibration mechanics and machine condition monitoring, focused on dynamic vibration absorbers.",
              notes: [
                "Conducted advanced research in *vibration mechanics and machine condition monitoring*, focusing on dynamic vibration absorbers for complex mechanical systems.",
                "Contributed to the development of a *graduate-level vibration mechanics textbook* while supporting instruction for core mechanical engineering coursework."
              ]
            },
            {
              id: "pratt",
              title: "Turbine Systems Engineer",
              company: "Pratt & Whitney / RTX",
              period: "2019 – 2020",
              energy: "$4M annual maintenance saved",
              symbol: "\u2708\uFE0F",
              logo: "assets/pratt.png",
              mark: "#fff -1.6% 46.7% / 414% auto",
              summary: "Thermo-mechanical lifing methods for single-crystal turbine blades at a multinational aerospace and defense conglomerate.",
              notes: [
                "Developed a unified *thermo-mechanical fatigue lifing methodology* for jet-engine turbine blades, enabling more accurate prediction of failure modes and reducing annual maintenance costs by *$4M*.",
                "Supported analytical investigations of crack initiation and propagation in single-crystal superalloy turbine blades under extreme thermal and mechanical loads.",
                "Quantified damage mechanisms to assess *next-generation manufacturing treatments* for tomorrow's turbine hardware."
              ]
            },
            {
              id: "gfusion",
              title: "Nuclear Fusion Engineer",
              company: "General Fusion",
              period: "2019 – 2020",
              energy: "Liquid-metal vortex test facility",
              symbol: "\u269B\uFE0F",
              logo: "assets/general_fusion.png",
              mark: "#fff 48.7% 50.3% / 116% auto",
              summary: "Experimental hardware for magnetized target fusion, raised $600M+ to commercialize fusion energy for the global power grid.",
              notes: [
                "Designed, analyzed, and built an experimental test facility to study *turbulent flow behavior of liquid-metal vortices* for advanced fusion reactor concepts.",
                "Enabled fluid dynamicists and plasma physicists to study flow stability, turbulence, and vortex dynamics under *extreme operating conditions*."
              ]
            },
            {
              id: "act",
              title: "Thermal Engineer",
              company: "Advanced Cooling Technologies",
              period: "2018",
              energy: "PCM heat exchanger · directed energy",
              symbol: "\u{1F321}\uFE0F",
              logo: "assets/act.png",
              mark: "#fff 50.0% 68.4% / 115% auto",
              summary: "Advanced cooling systems for directed-energy and aerospace programs.",
              notes: [
                "Designed and modeled a *phase-change material (PCM) plate heat exchanger* for thermal management of directed energy weapons, addressing transient, high-flux cooling challenges.",
                "Performed frequency-domain (FFT) analysis to optimize material selection and thermal response under pulsed energy loads."
              ]
            }
          ]
        }
      ]
    }
  }
};
