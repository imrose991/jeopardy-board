const CONFIG = {
  title: "Jeopardy!",
  subtitle: "Players scan the QR code to join on their phone",

  values: [200, 400, 600, 800, 1000],

  rounds: [
    { name: "Round 1", values: [100, 200, 300, 400, 500], categories: [
      { name: "Category 1", clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 2", clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 3", clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 4", clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 5", clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
    ]},
    { name: "Round 2", values: [200, 400, 600, 800, 1000], categories: [
      { name: "Category 6",  clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 7",  clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 8",  clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 9",  clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
      { name: "Category 10", clues: [ ["",""], ["",""], ["",""], ["",""], ["",""] ] },
    ]},
  ],

  // Final round. Set to null to skip it.
  final: null, // e.g. { category: "", clue: "", answer: "", seconds: 30 }

  // Fast Money: the top two players guess numbers, closest total wins. Set to [] or null to skip it.
  // Each entry: ["question", numeric answer]
  fastMoney: null, // e.g. [ ["question", 123], ["question", 456] ]

  // Emoji players can pick from when adding themselves.
  avatars: ["🐶","🐼","🐧","🦊","🐸","🐵","🐱","🦁","🐙","🦄","🐯","🐨"],
};
