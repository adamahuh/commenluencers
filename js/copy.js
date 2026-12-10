// Brain-rot voice for the commenting parts. Every message still says what to do.
export const COPY = {
  spotlight: "MAIN CHARACTER",
  fresh: "fresh · no 🔥 yet",
  deadChat: "dead chat 💀",
  deadChatLine: "no comments. be the main character.",
  auraTitle: "Aura Leaderboard",
  auraEmpty: "no aura farmed yet. it's giving NPC.",
  cookedTitle: "😂 Most cooked 💀",
  cookedEmpty: "nobody's cooked yet. say something unhinged.",
  npc: "you're an NPC rn. comment to farm aura.",
  placeholder: "say something with rizz…",
  nickPlaceholder: "type a name…",
  generate: "🎲 generate",
  needNick: "you need a name first. type one or hit 🎲 generate.",
  submit: "drop it",
  posted: "posted. now farm that aura.",
  reported: "reported. the room will decide.",
  report: "this ain't it",
  flagged: "flagged by the room · tap to see",
  censored: "censored",
  threadEmpty: "dead chat 💀 first comment gets the spotlight.",
  loud: "LOUD 🔊 heads up",
  play: "tap to play ▶",
  gone: "dead link 💀 this one's gone.",
};

const MAP = [
  [/10 seconds/i, "chill, you're speedrunning. one comment every 10 seconds."],
  [/own comment/i, "negative aura. you can't react to your own comment."],
  [/room rules/i, "that's not it. that comment breaks the room rules."],
  [/different nickname|name is taken/i, "that name's cooked. pick a different nickname."],
  [/slow down on the reactions/i, "bro is spamming. slow down on the reactions."],
  [/a lot of comments/i, "touch grass for a sec. that's a lot of comments."],
  [/very chatty/i, "this wifi is yapping too much. try again in a bit."],
  [/Nicknames are/i, "nicknames are 1 to 24 characters."],
  [/Comments are/i, "comments are 1 to 280 characters."],
];

export function say(msg) {
  for (const [re, out] of MAP) if (re.test(msg)) return out;
  return msg;
}
