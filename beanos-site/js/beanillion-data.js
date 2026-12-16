// ============================================================
// BEANILLION — answer banks
// Every answer comes from the Beanos Studios wiki ("everything" doc).
// Tier codes: P Plankton · C Too Clever · S Schooler · R Rare · D Deep Cut · O One in a Beanillion
//
// To add a prompt: add it to HAND_PROMPTS (or it's generated from CHARACTERS/FILMS),
// then add its id to the END of BEANILLION_ORDER so past dives keep their prompt.
// ============================================================
(function () {
  "use strict";

  const TIERS = {
    P: { key: "P", name: "Plankton", pts: 10, color: "#7ee08a", emoji: "🟩", blurb: "The obvious answer. Everybody said it." },
    C: { key: "C", name: "Too Clever", pts: 15, color: "#ff9f43", emoji: "🟧", blurb: "Sounds obscure — but everyone thinks of it." },
    S: { key: "S", name: "Schooler", pts: 30, color: "#5ec8ff", emoji: "🟦", blurb: "A step past the obvious." },
    R: { key: "R", name: "Rare", pts: 60, color: "#b48cff", emoji: "🟪", blurb: "Unusual. You know your Beanos." },
    D: { key: "D", name: "Deep Cut", pts: 85, color: "#ff5ea8", emoji: "🟥", blurb: "Seriously obscure. Were you on set?" },
    O: { key: "O", name: "One in a Beanillion", pts: 100, color: "#ffd23f", emoji: "⭐", blurb: "The rarest answer on the list." }
  };
  const TIER_ORDER = ["P", "C", "S", "R", "D", "O"];

  // ---------- films ----------
  // fame = how likely people are to name it (1–10)
  const FILMS = {
    cf1:   { title: "CF 1: Hats in Crime", fame: 7, aliases: ["cf1", "cf 1", "hats in crime", "cf one", "cheesy fingers 1"] },
    ph:    { title: "Prison Heist", fame: 7, aliases: [] },
    aah:   { title: "Alone at Home", fame: 8, aliases: [] },
    tot:   { title: "Tales of a Tender", fame: 3, aliases: ["tales of the tender", "tale of a tender"] },
    pb:    { title: "Planet Battles", fame: 9, aliases: ["planet battle"] },
    sg:    { title: "Starvation Games", fame: 7, aliases: ["the starvation games"] },
    exp:   { title: "The Experiment", fame: 5, aliases: [] },
    wbk:   { title: "The Water Bottle Kicker", fame: 5, aliases: ["wbk"] },
    hp:    { title: "Health Project", fame: 4, aliases: [] },
    gab:   { title: "The Gabafather", fame: 7, aliases: [] },
    ed:    { title: "Earthcake Debbie", fame: 5, aliases: ["earthquake debbie", "earth cake debbie"] },
    bs:    { title: "Bolan Supreme", fame: 5, aliases: [] },
    fix:   { title: "Fixation", fame: 6, aliases: [] },
    slarp: { title: "Project Slarp", fame: 6, aliases: ["slarp"] },
    risk:  { title: "Risk", fame: 6, aliases: [] },
    ody:   { title: "The Odyssey", fame: 8, aliases: ["odussy"] },
    bttb:  { title: "BACK TO THE BEANOS", fame: 10, aliases: ["bttb", "back 2 the beanos"] },
    dix:   { title: "DIXTER", fame: 9, aliases: [] },
    hs:    { title: "Health Short", fame: 1, aliases: [], extra: true }
  };

  // ---------- characters ----------
  // [name, film, actors ("; " separated), status A/D/U, fame 1–10, aliases, flags]
  // flags: "C" = Too Clever (sounds obscure, but it's the "clever" pick everyone makes)
  const CHARACTERS = [
    // CF 1: Hats in Crime
    ["Detective Cheesy Fingers", "cf1", "TeeJay Part", "D", 9, ["cheesy fingers", "detective cheesy", "detective fingers"]],
    ["The Killer", "cf1", "Norah Johncocks", "U", 7, ["the nurse", "nurse", "masked killer", "hats in crime killer"]],
    ["The Pink-Haired Sister", "cf1", "Brodizzle Mooligan", "A", 5, ["pink haired sister", "sister of the murdered lady", "pink sister"]],
    ["The Murdered Lady", "cf1", "Noran Keefer", "U", 5, ["murdered lady", "blonde girl", "the blonde girl", "blonde sister"]],
    ["The News Reporter", "cf1", "Noran Keefer", "U", 2, ["news reporter", "reporter"]],
    // Prison Heist
    ["Billy Bob", "ph", "TeeJay Part", "U", 7, ["officer billy bob", "billybob"]],
    ["Alvin", "ph", "Brodizzle Mooligan", "A", 3, ["escapee john"]],
    ["Nard", "ph", "Norah Johncocks", "A", 4, []],
    ["Jorkus", "ph", "Jorey Tree", "A", 7, []],
    ["Officer John", "ph", "Noran Keefer", "A", 2, ["john", "police officer john"]],
    ["The Spitting Guy", "ph", "Noran Keefer", "U", 3, ["spit boy", "spitting guy", "spitter", "spit guy"]],
    // Alone at Home
    ["Clevin", "aah", "Jorey Tree", "D", 8, ["home alone kid", "clevin plebington"]],
    ["Jeremy the Robber", "aah", "Tricky Leyasu", "U", 9, ["jeremy", "jeremy the thief"]],
    ["Clevin's Mom", "aah", "Noran Keefer", "A", 4, ["clevins mom", "mrs plebington", "clevins mother"]],
    ["Little Boy", "aah", "Caden Johncocks", "A", 2, []],
    ["The Loofa Delivery Driver", "aah", "Brodizzle Mooligan", "A", 3, ["loofa robber", "loofa delivery", "loofa delivery driver", "loofa driver", "delivery driver"]],
    ["Weird Boy", "aah", "Brodizzle Mooligan", "U", 1, []],
    ["Faint Boy", "aah", "TeeJay Part", "U", 1, []],
    ["Shoulder Boy", "aah", "Norah Johncocks", "U", 1, []],
    ["Mouth Boy", "aah", "Tricky Leyasu", "U", 1, []],
    // Tales of a Tender
    ["Jorkitus Smithen", "tot", "Jorey Tree", "A", 6, ["jorkitus"]],
    ["Billy Bob", "tot", "Tricky Leyasu", "U", 5, []],
    ["Toenail the Tiger", "tot", "Tricky Leyasu", "A", 6, ["toenail", "ankle biter", "the ankle biter"], "C"],
    ["Lead", "tot", "Norah Johncocks", "A", 3, ["goliath"]],
    ["Fisher Man Boy", "tot", "Norah Johncocks", "A", 3, ["fisherman", "fisher man", "fisherman boy", "the fisherman"]],
    ["The Bartender", "tot", "Noran Keefer", "A", 5, ["bartender", "tender"]],
    // Planet Battles
    ["Darth Vader", "pb", "TeeJay Part", "D", 10, ["vader", "anakin", "darth", "anakin skywalker"]],
    ["Luke", "pb", "Norah Johncocks", "A", 9, ["luke skywalker", "water boy"]],
    ["Leia", "pb", "Noran Keefer", "A", 9, ["princess leia", "leia organa", "leah"]],
    ["Han Solo", "pb", "Brodizzle Mooligan", "D", 9, ["han"]],
    ["Yoda", "pb", "Hoodsen Fountain", "A", 9, []],
    ["Obi Wan Colinobi", "pb", "Colin Wood", "U", 8, ["obi wan", "obiwan", "colinobi", "obi wan kenobi", "kenobi"]],
    ["Padme", "pb", "Hoodsen Fountain", "D", 6, ["padme amidala"]],
    ["The Bounty Hunter", "pb", "Hoodsen Fountain; Colin Wood", "U", 4, ["bounty hunter", "bounty hunters"]],
    ["The Yoda Fans", "pb", "TeeJay Part; Colin Wood", "D", 2, ["yoda fan", "yoda fans"]],
    ["The Bartender", "pb", "TeeJay Part", "U", 3, []],
    // Starvation Games
    ["Katshit Everdeed", "sg", "Ken Taco", "D", 8, ["katshit", "katshit everdeen"]],
    ["WeeJee Von Baggypants", "sg", "TeeJay Part", "D", 7, ["baggypants", "baggy pants", "weejee", "wee jee"]],
    ["Sheryl from Work", "sg", "Brodizzle Mooligan", "A", 7, ["sheryl"]],
    ["Scissorland Flinkleman", "sg", "Noran Keefer", "A", 5, ["scissorland", "flinkleman"]],
    ["Rue", "sg", "Noran Keefer", "D", 6, []],
    ["Carrot", "sg", "Colin Wood", "U", 8, ["carrot von lorenzo"]],
    ["Mr. Leyasu", "sg", "Tricky Leyasu", "D", 4, ["tricky leyasu", "leyasu"]],
    ["The Announcer", "sg", "TeeJay Part", "U", 2, ["announcer"]],
    ["The Pink-Haired Fighter", "sg", "Hoodsen Fountain", "D", 2, ["pink haired fighter", "pink haired guy"]],
    ["The Girl at the Start", "sg", "Sterla Bell", "U", 1, ["girl at the start", "random girl at start"]],
    // The Experiment
    ["The Entity", "exp", "Noran Keefer; Brodizzle Mooligan; Ken Taco", "A", 7, ["entity"]],
    ["Celery", "exp", "TeeJay Part", "D", 5, []],
    ["The Mad Scientist", "exp", "Colin Wood", "U", 6, ["mad scientist", "evil scientist", "scientist"]],
    ["Carrot", "exp", "Colin Wood", "D", 8, []],
    ["Trickey", "exp", "Tricky Leyasu", "D", 4, []],
    ["The Kid in Grey", "exp", "Brodizzle Mooligan", "D", 3, ["kid in grey", "kid in gray", "boy in grey"]],
    ["The Boy in the Blue Sweatshirt", "exp", "Norah Johncocks", "D", 2, ["boy in the blue sweatshirt", "blue sweatshirt boy", "boy in blue sweatshirt"]],
    ["The Possessed Girl", "exp", "Ken Taco", "A", 2, ["girl possessed by the entity", "possessed girl"]],
    ["Mudison", "exp", "Mudison Morgan", "D", 3, ["red haired girl"]],
    ["Muckenzie", "exp", "Muckenzie Oldwater", "D", 2, ["random girl"]],
    // The Water Bottle Kicker
    ["The Water Bottle Kicker", "wbk", "Colin Wood", "A", 7, ["water bottle kicker", "the kicker"]],
    ["Yacob", "wbk", "Norah Johncocks", "U", 6, ["jacob", "pink cowboy hat guy"]],
    ["The Water Bottle Kickee", "wbk", "Brodizzle Mooligan", "A", 4, ["kickee", "water bottle kickee", "water bottle owner", "bottle owner"]],
    ["The Cameraman", "wbk", "Noran Keefer", "A", 4, ["cameraman", "cameraman who dies", "camera man"]],
    ["Jorkus", "wbk", "TeeJay Part", "A", 7, []],
    ["Carrot", "wbk", "Colin Wood", "U", 8, []],
    // Health Project
    ["Jordan", "hp", "Tricky Leyasu", "D", 7, []],
    ["Mr. Diffensmirchtz", "hp", "Noran Keefer", "A", 7, ["diffensmirchtz", "mr d", "dr diffenschmirtz", "diffenschmirtz", "math teacher", "the math teacher"]],
    ["The Principal", "hp", "Noran Keefer", "A", 4, ["principal"]],
    ["Mrs. Palford", "hp", "Norah Johncocks", "A", 4, ["palford", "jordans mom"]],
    // The Gabafather
    ["The Gabafather", "gab", "Norah Johncocks", "U", 8, ["gabafather", "mafia boss"]],
    ["Police Chief Dickens", "gab", "Noran Keefer", "A", 6, ["chief dickens", "dickens", "police chief"]],
    ["The Old Officer", "gab", "Brodizzle Mooligan", "D", 5, ["old officer", "old cop", "old police officer", "narcoleptic cop"]],
    ["The Younger Officer", "gab", "TeeJay Part", "A", 5, ["younger officer", "young cop", "young officer", "younger police officer"]],
    ["Kitty Meow Meow", "gab", "Oliver the cat", "A", 6, ["kitty", "oliver", "oliver the cat"], "C"],
    ["Lil Pepperoni", "gab", "Caden Johncocks", "A", 6, ["pepperoni", "little pepperoni"], "C"],
    ["Tony", "gab", "Hoodsen Fountain", "U", 3, []],
    ["Josepie", "gab", "Tricky Leyasu", "U", 3, ["josepi"]],
    ["Don", "gab", "Jorey Tree", "U", 3, []],
    // Earthcake Debbie
    ["King Debbie", "ed", "Tricky Leyasu", "U", 8, ["king debra"]],
    ["Grandpa Jo", "ed", "Jorey Tree", "D", 6, ["grandpa joe"]],
    ["Grandma Lucielle", "ed", "Norah Johncocks", "D", 6, ["lucielle", "lucille", "grandma lucille"]],
    ["Dutch", "ed", "Hoodsen Fountain", "D", 5, []],
    ["Chip", "ed", "Noran Keefer", "D", 4, []],
    ["Chud", "ed", "Colin Wood", "D", 5, []],
    ["Hairy Ball", "ed", "Norah Johncocks", "U", 2, []],
    ["The News Reporter", "ed", "", "U", 2, []],
    // Bolan Supreme
    ["Bolan", "bs", "Noran Keefer", "A", 8, []],
    ["Guger", "bs", "Norah Johncocks", "A", 6, []],
    ["Mrs. MacGarvi", "bs", "Tricky Leyasu", "A", 4, ["macgarvi", "the coach", "ping pong coach"]],
    ["Judson", "bs", "Hoodsen Fountain", "A", 3, []],
    ["Guger's Girl", "bs", "Hoodsen Fountain", "A", 3, ["gugers girl", "gugers girlfriend"]],
    ["Jorkus", "bs", "Jorey Tree", "A", 7, []],
    // Fixation
    ["Bear", "fix", "Noran Keefer", "U", 7, []],
    ["Nikki", "fix", "Ken Taco", "U", 7, ["dikki", "freaky nikki"]],
    ["Ian", "fix", "Norah Johncocks", "A", 6, []],
    ["Sarah", "fix", "Jorey Tree", "D", 5, []],
    ["Shitty", "fix", "a stuffed animal", "D", 5, ["shitty the cat", "bears cat"], "C"],
    ["Shaniqua", "fix", "TeeJay Part", "A", 5, []],
    ["The Cat Killer", "fix", "TeeJay Part", "A", 3, ["cat killer"]],
    ["The Waitress", "fix", "Hoodsen Fountain", "A", 2, ["waitress"]],
    ["Steve", "fix", "Hoodsen Fountain", "A", 1, []],
    ["Joe's Jewelry Man", "fix", "Tricky Leyasu", "A", 2, ["jewelry man", "joes jewelry", "jewelry guy"]],
    ["The Music Store Owner", "fix", "Tricky Leyasu", "A", 1, ["music store owner", "antique store owner", "store owner"]],
    // Project Slarp
    ["Guten", "slarp", "Noran Keefer", "A", 7, ["slarp salesman", "the salesman"]],
    ["The Soldier", "slarp", "Tricky Leyasu", "A", 6, ["soldier", "slarp soldier", "former soldier"], "C"],
    ["The Alien President", "slarp", "Brodizzle Mooligan", "D", 6, ["alien president", "alien", "fake president"]],
    ["The President", "slarp", "Brodizzle Mooligan", "U", 4, ["president"]],
    ["Scattergories Guy", "slarp", "TeeJay Part", "U", 2, []],
    ["President Supporter", "slarp", "Tricky Leyasu", "U", 1, []],
    // Risk
    ["The Roman General", "risk", "Tricky Leyasu", "U", 6, ["roman general"]],
    ["The Neanderthal", "risk", "Colin Wood", "U", 6, ["neanderthal", "caveman"]],
    ["The Pirate", "risk", "Norah Johncocks", "U", 5, ["pirate"]],
    ["The Boy Who Never Got to Play", "risk", "TeeJay Part", "A", 6, ["boy who never got to play", "the boy who never played"], "C"],
    ["Chud", "risk", "Noran Keefer", "A", 5, []],
    ["Timmus", "risk", "Tricky Leyasu", "D", 2, []],
    ["The Farmer", "risk", "Jorey Tree", "U", 3, ["farmer"]],
    ["Colonial Boy", "risk", "TeeJay Part", "U", 2, []],
    ["Modern Day Boy", "risk", "Hoodsen Fountain", "U", 2, []],
    // The Odyssey
    ["Odysseus", "ody", "Jorey Tree", "A", 9, ["ulysses"]],
    ["Telemachus", "ody", "Hoodsen Fountain", "A", 6, []],
    ["Penelope", "ody", "Ken Taco", "A", 6, []],
    ["Antinous", "ody", "Tricky Leyasu", "A", 5, []],
    ["Agamemnon", "ody", "TeeJay Part", "A", 5, []],
    ["The Cyclops", "ody", "Colin Wood", "U", 6, ["cyclops", "polyphemus"]],
    ["Eurymachus", "ody", "TeeJay Part", "A", 3, []],
    ["Mentor", "ody", "Norah Johncocks", "A", 3, []],
    ["Eumaeus", "ody", "Colin Wood", "A", 3, []],
    ["Dikicus", "ody", "Tricky Leyasu", "D", 3, []],
    ["Athena", "ody", "Ken Taco", "U", 3, []],
    ["Eurylochus", "ody", "TeeJay Part", "U", 1, []],
    ["The Trojan Guard", "ody", "Colin Wood", "U", 2, ["trojan guard"]],
    // BACK TO THE BEANOS
    ["Brody McFart", "bttb", "Brodizzle Mooligan", "A", 9, ["brody", "mcfart"]],
    ["Gramps", "bttb", "Jorey Tree", "A", 9, []],
    ["Brody's Mom", "bttb", "Noran Keefer", "A", 5, ["brodys mom", "brody mom"]],
    ["Brody's Dad", "bttb", "TeeJay Part", "A", 4, ["brodys dad", "brody dad"]],
    ["The Water Salesman", "bttb", "Tricky Leyasu", "A", 5, ["water salesman"]],
    ["The Dinosaur", "bttb", "Norah Johncocks", "U", 4, ["dinosaur", "dino", "t rex", "trex"]],
    // DIXTER
    ["Dixie", "dix", "Brodizzle Mooligan", "D", 9, ["east rottendam ripper", "east rotterdam ripper"]],
    ["The Skull Killer", "dix", "TeeJay Part", "D", 7, ["skull killer"]],
    ["Debra", "dix", "Noran Keefer", "A", 6, []],
    ["Doakes", "dix", "Tricky Leyasu", "A", 6, []],
    ["Harry", "dix", "Norah Johncocks", "A", 5, []],
    ["Masuka", "dix", "Hoodsen Fountain", "A", 4, []],
    ["Angel", "dix", "Jorey Tree", "A", 4, []],
    ["Brandy Hayville", "dix", "Norah Johncocks", "D", 2, ["brandy"]],
    ["The Opening Victim", "dix", "Hoodsen Fountain", "D", 1, ["opening victim", "spongebob guy"]],
    // Health Short (a video, not a film)
    ["Norm", "hs", "Noran Keefer", "U", 1, ["normal norm"]],
    ["The Fitness Influencer", "hs", "Hoodsen Fountain", "U", 1, ["fitness influencer", "influencer"]],
    ["The Personal Trainer", "hs", "Noran Keefer", "U", 1, ["personal trainer", "trainer"]],
    ["Norm's Mom", "hs", "Jorey Tree", "U", 1, ["norms mom"]]
  ];

  const CAST = [
    ["Noran Keefer", "P", ["noran", "keefer"]],
    ["Norah Johncocks", "P", ["norah"]],
    ["Brodizzle Mooligan", "P", ["brodizzle", "mooligan", "brody"]],
    ["Tricky Leyasu", "P", ["tricky", "leyasu"]],
    ["TeeJay Part", "S", ["teejay", "tj", "tee jay"]],
    ["Jorey Tree", "S", ["jorey"]],
    ["Hoodsen Fountain", "R", ["hoodsen"]],
    ["Colin Wood", "R", ["colin"]],
    ["Ken Taco", "R", ["ken"]],
    ["Oliver the cat", "C", ["oliver", "oliver the cat", "kitty meow meow"]],
    ["Caden Johncocks", "D", ["caden"]],
    ["Sterla Bell", "D", ["sterla"]],
    ["Mudison Morgan", "D", ["mudison"]],
    ["Muckenzie Oldwater", "D", ["muckenzie"]],
    ["AJ", "O", ["a j", "a.j."]]
  ];

  // ---------- hand-written prompts ----------
  // answers: [name, tier, aliases, note]
  const HAND_PROMPTS = [
    {
      id: "films",
      q: "Name a Beanos Studios film",
      films: true,
      extraAnswers: [["Untitled Russia film", "O", ["russia film", "the russia film", "russia movie", "untitled russia movie", "unreleased russia film", "aj film"], "Unreleased"]]
    },
    {
      id: "cast",
      q: "Name a Beanos Studios cast member",
      answers: CAST.map(([n, t, a]) => [n, t, a, n === "AJ" ? "Untitled Russia film" : (n === "Oliver the cat" ? "Kitty Meow Meow" : "")])
    },
    {
      id: "food",
      q: "Name a food or drink from a Beanos film",
      answers: [
        ["Pizza crust", "P", ["pizza", "crust", "pizza crusts"], "Prison Heist"],
        ["Zebra Cakes", "P", ["zebra cake", "little debbie zebra cakes", "debra cakes", "debra cake"], "Alone at Home, Earthcake Debbie"],
        ["Water", "P", ["bottled water", "water bottle", "a water bottle"], "everywhere"],
        ["Cosmic Brownies", "S", ["cosmic brownie", "brownies", "brownie"], "Alone at Home"],
        ["Soy sauce", "S", ["soysauce"], "Tales of a Tender"],
        ["Apple fritters", "S", ["apple fritter", "fritters", "fritter"], "The Gabafather"],
        ["Potato chips", "S", ["chips", "pickle chips", "pickle potato chips", "crisps"], "Planet Battles"],
        ["Mayonnaise", "C", ["mayo"], "CF 1: Hats in Crime"],
        ["Holy water", "R", [], "CF 1, The Water Bottle Kicker"],
        ["Pepsi", "R", [], "Tales of a Tender"],
        ["Sparkling water", "R", ["seltzer"], "Planet Battles"],
        ["Soda", "R", ["pop"], "Planet Battles"],
        ["Berries", "R", ["berry", "poison berries", "strange berries"], "The Odyssey"],
        ["Hot Cheetos", "D", ["cheetos", "hot cheeto", "flamin hot cheetos", "flaming hot cheetos"], "Health Short"],
        ["Mountain Valley Spring Water", "D", ["mountain valley", "mountain valley water"], "BACK TO THE BEANOS"],
        ["Carrot", "D", ["carrots"], "Starvation Games (the bet)"],
        ["Cascade Mountain Spring Water", "O", ["cascade", "cascade mountain", "cascade water", "cascade spring water", "butt falls water"], "BACK TO THE BEANOS — straight from Butt Falls"]
      ]
    },
    {
      id: "weapons",
      q: "Name a weapon used in a Beanos film",
      answers: [
        ["Katana", "P", ["giant katana", "fire aspect katana", "fire aspect 3 katana"], "CF 1, Prison Heist, Starvation Games"],
        ["Lightsaber", "P", ["light saber", "lightsabers"], "Planet Battles, CF 1"],
        ["Gun", "P", ["guns", "pistol", "rifle", "handgun"], "lots"],
        ["Sword", "S", ["swords"], "The Odyssey"],
        ["Wrench", "S", ["katshits wrench"], "Starvation Games"],
        ["Water bottle", "S", ["water bottles", "bottle"], "The Water Bottle Kicker"],
        ["SLARP", "C", ["slarp cream"], "Project Slarp"],
        ["Tennis racket", "R", ["racket", "tennis racquet", "racquet"], "Starvation Games"],
        ["Catapult", "R", ["catapults"], "Risk"],
        ["Broom", "R", [], "Risk"],
        ["Drugged drink", "R", ["poisoned drink", "poison", "drugged drinks"], "The Experiment"],
        ["Lego spaceship", "D", ["lego", "lego ship", "spaceship"], "Risk"],
        ["One Wish Willow", "D", ["wish willow", "willow"], "Fixation"],
        ["Pink cowboy hat", "O", ["hat", "cowboy hat", "pink hat", "flying hat", "the sisters hat"], "CF 1: Hats in Crime — it takes down the Killer"]
      ]
    },
    {
      id: "places",
      q: "Name a place from a Beanos film",
      answers: [
        ["The Death Star", "P", ["death star"], "Planet Battles"],
        ["Wegmans", "P", [], "BACK TO THE BEANOS"],
        ["Troy", "P", [], "The Odyssey"],
        ["Prison", "P", ["the prison", "jail"], "Prison Heist"],
        ["Ithaca", "S", [], "The Odyssey"],
        ["Uranus", "S", [], "Project Slarp"],
        ["Nursing home", "S", ["the nursing home", "old folks home"], "CF 1, BACK TO THE BEANOS"],
        ["Yoda's planet", "S", ["yodas planet", "yodas house", "dagobah"], "Planet Battles"],
        ["District 41", "S", ["district forty one"], "Starvation Games"],
        ["A bar", "S", ["bar", "the bar", "wild western bar", "western bar", "space bar", "saloon"], "Tales of a Tender, Planet Battles"],
        ["Harvard", "C", ["harvard university"], "Starvation Games, Health Project"],
        ["The bunker", "R", ["bunker", "secret bunker"], "Earthcake Debbie"],
        ["Deboria", "R", ["royal court of deboria", "royal court"], "Earthcake Debbie"],
        ["Beanos Laboratories", "R", ["beanos labs", "beanos lab", "beanos laboratory"], "The Experiment"],
        ["Bingo hall", "R", ["bingo", "bingo night"], "Fixation"],
        ["Antique store", "R", ["antique shop"], "Fixation"],
        ["East Rotterdam Road", "R", ["east rottendam road", "east rotterdam", "east rottendam"], "DIXTER"],
        ["Madagascar", "D", [], "Risk"],
        ["The Cyclops's island", "D", ["cyclops island", "cyclopes island", "the island"], "The Odyssey"],
        ["Yale", "D", ["yale university"], "Health Project"],
        ["St. John Fisher University", "D", ["st john fisher", "saint john fisher", "john fisher"], "Health Project"],
        ["The Euphrates River", "D", ["euphrates", "euphrates river"], "Tales of a Tender"],
        ["Arkansas", "D", [], "Tales of a Tender"],
        ["Guten's lair", "D", ["gutens lair", "lair", "slarp reserve"], "Project Slarp"],
        ["Butt Falls", "O", [], "BACK TO THE BEANOS"]
      ]
    },
    {
      id: "recurring",
      q: "Name a character name used in more than one Beanos film",
      answers: [
        ["Carrot", "P", [], "Starvation Games, The Experiment, The Water Bottle Kicker"],
        ["Jorkus", "P", [], "Prison Heist, The Water Bottle Kicker, Bolan Supreme"],
        ["Chud", "S", [], "Earthcake Debbie, Risk"],
        ["Billy Bob", "S", [], "Prison Heist, Tales of a Tender"],
        ["Darth Vader", "C", ["vader", "darth vader mask"], "His mask turns up in CF 1, Prison Heist and The Odyssey"],
        ["The Bartender", "R", ["bartender"], "Tales of a Tender, Planet Battles"],
        ["The News Reporter", "R", ["news reporter", "reporter"], "CF 1, Earthcake Debbie"],
        ["Boy in Grey", "D", ["kid in grey", "boy in gray", "kid in gray"], "The Experiment, Risk"],
        ["Debra", "D", ["earthquake debra"], "DIXTER, Earthcake Debbie"],
        ["Leia", "O", [], "Planet Battles — and Sarah dresses as Leia in Fixation"]
      ]
    },
    {
      id: "vader-mask",
      q: "Name a character who wears a Darth Vader mask",
      answers: [
        ["Darth Vader", "P", ["vader", "anakin"], "Planet Battles"],
        ["Detective Cheesy Fingers", "S", ["cheesy fingers"], "CF 1: Hats in Crime"],
        ["Billy Bob", "R", ["officer billy bob"], "Prison Heist"],
        ["Agamemnon", "O", [], "The Odyssey"]
      ]
    },
    {
      id: "cops",
      q: "Name a police officer or detective from a Beanos film",
      answers: [
        ["Detective Cheesy Fingers", "P", ["cheesy fingers"], "CF 1"],
        ["Billy Bob", "P", ["officer billy bob"], "Prison Heist"],
        ["Police Chief Dickens", "S", ["chief dickens", "dickens"], "The Gabafather"],
        ["Doakes", "S", [], "DIXTER"],
        ["The Old Officer", "S", ["old officer", "old cop", "narcoleptic cop"], "The Gabafather"],
        ["The Younger Officer", "S", ["younger officer", "young cop", "young officer"], "The Gabafather"],
        ["Dixie", "C", [], "DIXTER — he works with the police"],
        ["Debra", "R", [], "DIXTER"],
        ["Angel", "R", [], "DIXTER"],
        ["Masuka", "R", [], "DIXTER"],
        ["Officer John", "O", ["john", "police officer john"], "Prison Heist — later an unprofessional bird caller"]
      ]
    },
    {
      id: "killers",
      q: "Name a Beanos character who kills someone",
      answers: [
        ["The Killer", "P", ["killer", "the nurse"], "CF 1"],
        ["Darth Vader", "P", ["vader", "anakin"], "Planet Battles"],
        ["The Skull Killer", "P", ["skull killer"], "DIXTER"],
        ["Dixie", "P", [], "DIXTER"],
        ["Luke", "S", [], "Planet Battles"],
        ["Nikki", "S", ["dikki"], "Fixation"],
        ["The Entity", "S", ["entity"], "The Experiment"],
        ["Doakes", "S", [], "DIXTER"],
        ["Katshit Everdeed", "S", ["katshit"], "Starvation Games"],
        ["WeeJee Von Baggypants", "S", ["baggypants", "baggy pants"], "Starvation Games"],
        ["Yoda", "C", [], "Planet Battles — he kills his own fans"],
        ["Ian", "R", [], "Fixation — one joke wish"],
        ["Jorkus", "R", [], "Prison Heist"],
        ["The Soldier", "R", ["soldier"], "Project Slarp"],
        ["Guten", "R", [], "Project Slarp"],
        ["King Debbie", "R", [], "Earthcake Debbie — the whole world"],
        ["The Younger Officer", "R", ["younger officer", "young cop"], "The Gabafather"],
        ["The Mad Scientist", "R", ["mad scientist", "scientist"], "The Experiment — three test subjects"],
        ["The Cat Killer", "R", ["cat killer"], "Fixation"],
        ["Don", "D", [], "The Gabafather"],
        ["Tony", "D", [], "The Gabafather"],
        ["Josepie", "D", [], "The Gabafather"],
        ["The Water Bottle Kickee", "O", ["kickee", "water bottle owner", "bottle owner"], "The Water Bottle Kicker — he throws a bottle at Yacob"]
      ]
    },
    {
      id: "comebacks",
      q: "Name a character who comes back from the dead (or seems to)",
      answers: [
        ["Sheryl from Work", "P", ["sheryl"], "Starvation Games"],
        ["Yacob", "P", [], "The Water Bottle Kicker"],
        ["Grandma Lucielle", "S", ["lucielle", "lucille"], "Earthcake Debbie"],
        ["The Murdered Lady", "S", ["murdered lady", "blonde girl"], "CF 1"],
        ["The Cameraman", "S", ["cameraman"], "The Water Bottle Kicker"],
        ["Jorkus", "S", [], "The Water Bottle Kicker"],
        ["Carrot", "C", [], "Dies in The Experiment, kicks bottles in The Water Bottle Kicker"],
        ["Billy Bob", "R", [], "Prison Heist — \"Or maybe not...?\""],
        ["The Possessed Girl", "D", ["possessed girl", "girl possessed by the entity"], "The Experiment"],
        ["The Pink-Haired Sister", "O", ["pink haired sister", "sister"], "CF 1 — her hand twitches"]
      ]
    },
    {
      id: "parents",
      q: "Name a Beanos character who is a parent or grandparent",
      answers: [
        ["Clevin's Mom", "P", ["clevins mom"], "Alone at Home"],
        ["Brody's Mom", "P", ["brodys mom"], "BACK TO THE BEANOS"],
        ["Brody's Dad", "P", ["brodys dad"], "BACK TO THE BEANOS"],
        ["Gramps", "C", [], "BACK TO THE BEANOS — he's actually Brody's best friend"],
        ["Grandpa Jo", "S", ["grandpa joe"], "Earthcake Debbie"],
        ["Grandma Lucielle", "S", ["lucielle", "lucille"], "Earthcake Debbie"],
        ["Mrs. Palford", "S", ["palford", "jordans mom"], "Health Project"],
        ["Odysseus", "S", [], "The Odyssey"],
        ["Penelope", "S", [], "The Odyssey"],
        ["Harry", "S", [], "DIXTER"],
        ["Padme", "R", [], "Planet Battles"],
        ["Darth Vader", "R", ["vader", "anakin"], "Planet Battles"],
        ["Norm's Mom", "D", ["norms mom"], "Health Short"],
        ["The Neanderthal", "O", ["neanderthal", "caveman"], "Risk — Chud's dad"]
      ]
    },
    {
      id: "food-names",
      q: "Name a Beanos character with a food in their name",
      answers: [
        ["Carrot", "P", [], "Starvation Games and more"],
        ["Detective Cheesy Fingers", "P", ["cheesy fingers"], "CF 1"],
        ["Celery", "S", [], "The Experiment"],
        ["Lil Pepperoni", "S", ["pepperoni"], "The Gabafather"],
        ["Chip", "S", [], "Earthcake Debbie"],
        ["King Debbie", "C", [], "Earthcake Debbie"],
        ["The Water Salesman", "R", ["water salesman"], "BACK TO THE BEANOS"],
        ["Brandy Hayville", "O", ["brandy"], "DIXTER"]
      ]
    },
    {
      id: "leaders",
      q: "Name a Beanos character who is in charge of something",
      answers: [
        ["King Debbie", "P", [], "Earthcake Debbie"],
        ["The Gabafather", "P", ["gabafather"], "The Gabafather"],
        ["The President", "P", ["president"], "Project Slarp"],
        ["Leia", "S", ["princess leia"], "Planet Battles"],
        ["Odysseus", "S", [], "The Odyssey"],
        ["Agamemnon", "S", [], "The Odyssey"],
        ["The Roman General", "S", ["roman general"], "Risk"],
        ["Darth Vader", "C", ["vader"], "Planet Battles"],
        ["Police Chief Dickens", "R", ["chief dickens", "dickens"], "The Gabafather"],
        ["The Principal", "R", ["principal"], "Health Project"],
        ["Athena", "R", [], "The Odyssey"],
        ["Penelope", "R", [], "The Odyssey"],
        ["The Alien President", "D", ["alien president"], "Project Slarp"],
        ["The Mad Scientist", "D", ["mad scientist"], "The Experiment"],
        ["Guten", "O", [], "Project Slarp — he runs Slarpen Concorporated all by himself"]
      ]
    },
    {
      id: "edited-brodizzle",
      q: "Name a film edited by Brodizzle Mooligan",
      answers: [
        ["BACK TO THE BEANOS", "P", ["back to the beanos", "bttb"], ""],
        ["Project Slarp", "S", ["slarp"], ""],
        ["The Water Bottle Kicker", "R", ["water bottle kicker", "wbk"], ""],
        ["Starvation Games", "O", [], ""]
      ]
    },
    {
      id: "parodies",
      q: "Name a Beanos film that parodies a famous movie, show or story",
      answers: [
        ["Planet Battles", "P", [], "Star Wars"],
        ["BACK TO THE BEANOS", "P", ["back to the beanos", "bttb"], "Back to the Future"],
        ["The Gabafather", "P", ["gabafather"], "The Godfather"],
        ["DIXTER", "P", [], "Dexter"],
        ["The Odyssey", "S", ["odyssey", "odussy"], "Homer's Odyssey"],
        ["Starvation Games", "S", [], "The Hunger Games"],
        ["Alone at Home", "S", [], "Home Alone"],
        ["Risk", "C", [], "The board game"],
        ["CF 1: Hats in Crime", "R", ["cf1", "cf 1", "hats in crime"], "Detective mysteries"],
        ["Earthcake Debbie", "D", ["earthquake debbie"], "Little Debbie snacks"],
        ["Health Project", "D", [], "Health-class videos"],
        ["Tales of a Tender", "O", ["tales of the tender"], "David vs Goliath, in tale two"]
      ]
    }
  ];

  // Generated prompt definitions (built in the engine from CHARACTERS / FILMS)
  const ACTOR_SLUGS = {
    noran: "Noran Keefer", norah: "Norah Johncocks", teejay: "TeeJay Part", tricky: "Tricky Leyasu",
    brodizzle: "Brodizzle Mooligan", jorey: "Jorey Tree", hoodsen: "Hoodsen Fountain", colin: "Colin Wood", ken: "Ken Taco"
  };

  // ---------- the daily order ----------
  // Dive #1 is the first entry. Only ever ADD to the end of this list.
  const BEANILLION_ORDER = [
    "characters",
    "films",
    "chars-film-pb",
    "chars-actor-tricky",
    "weapons",
    "cast",
    "chars-film-dix",
    "killers",
    "food",
    "chars-film-aah",
    "chars-actor-noran",
    "places",
    "films-actor-teejay",
    "chars-film-sg",
    "vader-mask",
    "chars-actor-brodizzle",
    "parents",
    "chars-film-ody",
    "recurring",
    "chars-film-gab",
    "chars-actor-norah",
    "dead",
    "chars-film-fix",
    "films-actor-tricky",
    "cops",
    "chars-film-exp",
    "chars-actor-jorey",
    "food-names",
    "chars-film-ed",
    "comebacks",
    "chars-film-bttb",
    "chars-actor-teejay",
    "parodies",
    "chars-film-risk",
    "films-actor-brodizzle",
    "chars-film-ph",
    "leaders",
    "chars-actor-hoodsen",
    "chars-film-cf1",
    "films-actor-jorey",
    "chars-film-tot",
    "edited-brodizzle",
    "chars-actor-colin",
    "chars-film-wbk",
    "films-actor-hoodsen",
    "chars-film-bs",
    "chars-actor-ken",
    "chars-film-slarp",
    "edited-noran",
    "films-actor-colin"
  ];

  window.BEANILLION_DATA = { TIERS, TIER_ORDER, FILMS, CHARACTERS, CAST, HAND_PROMPTS, ACTOR_SLUGS, BEANILLION_ORDER };
})();
