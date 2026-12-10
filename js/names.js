// Random nickname: a brain-rot word plus a random run of digits, e.g. "rizzler_48213".
// Words are kept clean so generated names always pass the nickname filter.
const WORDS = [
  "sigma", "npc", "rizzler", "aura", "goblin", "gremlin", "delulu", "mewer", "yapper", "lurker",
  "cooked", "bussin", "skibidi", "noob", "speedrun", "maincharacter", "sidequest", "lowkey", "vibe", "glitch",
];

function rand(n) {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
}

export function generateNick() {
  const word = WORDS[rand(WORDS.length)];
  const digits = String(rand(100000)).padStart(3 + rand(3), "0"); // 3 to 5 digits
  return `${word}_${digits}`.slice(0, 24);
}
