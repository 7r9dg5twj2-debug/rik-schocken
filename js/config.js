export const ROSTER = [
  { name: "Chris",  slug: "chris",  rikStyle: "table", revealDelay: 100,  shakes: 0, style: "chris" },
  { name: "Eugen",  slug: "eugen",  rikStyle: "cup",   revealDelay: 2000, shakes: 5, style: "eugen" },
  { name: "Marcel", slug: "marcel", rikStyle: "cup",   revealDelay: 2000, shakes: 2, style: "marcel" },
  { name: "Martin", slug: "martin", rikStyle: "cup",   revealDelay: 2000, shakes: 1, style: "martin" },
  { name: "Maxi",   slug: "maxi",   rikStyle: "table", revealDelay: 2000, shakes: 2, style: "maxi" },
  { name: "Till",   slug: "till",   rikStyle: "cup",   revealDelay: 2000, shakes: 2, style: "till" },
  { name: "Tim",    slug: "tim",    rikStyle: "table", revealDelay: 2000, shakes: 1, style: "tim" },
  { name: "Tobi",   slug: "tobi",   rikStyle: "cup",   revealDelay: 2000, shakes: 1, style: "tobi" },
  { name: "Volker", slug: "volker", rikStyle: "cup",   revealDelay: 2000, shakes: 2, style: "volker" }
];


export const ENABLE_PLAYER_QUOTES = true;

export const CHRIS_QUOTES = [
   "Eine 40-Stunden Woche ist ja schon fast Sklaverei.",
   "Ich muss jeden Tag eine halbe Überstunde machen.",
   "Ja, ich hab auch nur noch 4 Wochen Resturlaub für Weihnachten."
];
export const EUGEN_QUOTES = [
   "Letztens war ich wieder mit\nmeinem anderen Stammtisch unterwegs.",
   "Am Ende kackt die Ente.",
   "Kann ich noch ein Mythos haben, bitte?"
];
export const MARCEL_QUOTES = [
   "Es ist so schön hier zu sein."
];
export const MARTIN_QUOTES = [
   "Mein Nachbar Magnus ist der Beste!",
   "Ich hab ein neues Gerät für den Rasen.",
   "Eine kleine Pommes bitte.",
   "Können wir noch etwas Brot haben?" 
];
export const MAXI_QUOTES = [
   "Boah, Elternsprechtage sind einfach top!"
];
export const TILL_QUOTES = [
  "Meine Nebenkosten sind explodiert!",
  "Hast du mal die Stromrechnung gesehen?",
  "Stromabschlag schon wieder erhöht...",
  "Betriebskostenabrechnung: 400 € Nachzahlung!",
  "Müllgebühren sind auch nicht mehr normal."
];
export const TIM_QUOTES = [
   "Die neuen Steuervorschriften sind einzigartig."
];
export const TOBI_QUOTES = [
   "Geil so eine 4-Tage Woche."
];
export const VOLKER_QUOTES = [
   "Früher war alles besser!",
   "Als ich in eurem Alter war...",
];

export const PLAYER_QUOTE_MAP = {
  Chris: CHRIS_QUOTES,
  Eugen: EUGEN_QUOTES,
  Marcel: MARCEL_QUOTES,
  Martin: MARTIN_QUOTES,
  Maxi: MAXI_QUOTES,
  Till: TILL_QUOTES,
  Tim: TIM_QUOTES,
  Tobi: TOBI_QUOTES,
  Volker: VOLKER_QUOTES
};


export const PLAYER_QUOTES = {
  general: [
    "So wird das heute nix.",
    "Mutig, mutig.",
    "Kein schlechtes Kino hier."
  ],
  highRoll: [
    "Starkes Brett!",
    "Oh, schöner Wurf.",
    "Großes Tennis."
  ],
  lowRoll: [
    "Autsch, das war nix.",
    "Kellerkind-Alarm.",
    "Den Deckel riecht man schon."
  ],
  street: [
    "Tolle Straße."
  ]
};


export const STORAGE_KEY = "rik_schocken_session_v1";
export const PENALTY_EURO = 5;
export const KB_THRESHOLD = 3;
