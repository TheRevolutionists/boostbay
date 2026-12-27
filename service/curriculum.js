const freePlay = 'https://www.rocketleague.com/news/using-the-new-free-play-controls-and-training-pack-refresh';
const packSource = 'https://www.rocketleague.com/news/new-training-packs--learn-the-moves-from-rocket-league-history';
const otherPackSource = 'https://www.rocketleague.com/news/community-spotlight--practice-makes-perfect';

const drillRows = [
  ['contact', 'Controlled first touches', 'Control', 5, 'Free Play', 'Put the ball in front of you with Take Possession. Drive through the middle of the ball at half speed. Alternate a soft touch you can follow with a firm touch toward a corner.', 'Keep the ball within one car length on 7 of 10 soft touches.'],
  ['landings', 'Land on your wheels', 'Recoveries', 5, 'Free Play', 'Jump from the wall at three different heights. Use air roll to land wheels down and hold powerslide briefly when your momentum and car face different directions.', 'Make 8 of 10 landings and move immediately after touching down.'],
  ['basic-rotation', 'Defend from the goal side', 'Game sense', 6, 'Replay', 'Watch one conceded goal. Pause five seconds earlier and draw the line from the ball to your net. See if you could get goal side before committing to the ball.', 'Find two earlier routes that cover the net and still let you challenge.'],
  ['powershots', 'Place your power shots', 'Shooting', 8, 'Custom Training', 'Aim at the open half of the net. Line up the nose before dodging and compare hits made just after a bounce with hits made while the ball is rising.', 'Place 7 of 10 shots in the intended half.', '7380-12D1-8D8D-ACB2', 'Noir1992', otherPackSource],
  ['frontpost', 'Clear away from danger', 'Defense', 6, 'Free Play', 'Use Defend Shot from different starting spots near the net. Aim saves toward the wall nearest the incoming ball. Recover through a small pad before resetting.', 'Clear 8 of 10 shots out of the middle.'],
  ['pad-route', 'Build a small-pad route', 'Recoveries', 5, 'Free Play', 'Drive from an attacking corner back to your net using three small pads. Keep your camera on the play where possible. Repeat from both sides of the field.', 'Run each route twice while staying out of the corner boost lane.'],
  ['dribble', 'Catch, turn, and keep possession', 'Control', 8, 'Free Play', 'Use Pass Ball and match its speed before the first touch. Catch inside your front quarter and make a shallow turn toward a side wall. Alternate left and right.', 'Make 6 of 10 catches with a second touch available.'],
  ['backpost', 'Rotate through the back post', 'Game sense', 6, 'Replay', 'Observe one defensive sequence from a teammate’s view. Check whether your approach left them room to challenge. Identify when you could rotate behind them and collect pads.', 'Flag three defensive rotations and choose a safer path for each.'],
  ['low-aerial', 'Win early aerial contacts', 'Aerials', 7, 'Free Play', 'Use Launch Ball. Start close, face the direction of travel, jump with your nose angled up, and boost through the contact. Land facing away from the opponent’s goal.', 'Touch 7 of 10 balls and recover under control.'],
  ['shadow', 'Shadow and force the outside', 'Defense', 8, 'Custom Training', 'Approach from the goal side. Match the ball carrier’s speed, leave space to react, and turn into the save as the attacker commits.', 'Save 7 of 10 attempts with at least 5 clears away from the center.', '9EF6-3C57-C7BD-96C8', 'Timbo2k', packSource],
  ['breakaway-pass', 'Hit a teammate’s lane', 'Game sense', 8, 'Custom Training', 'Before the touch, point your nose toward the receiving lane. Alternate a soft ball into space with a faster pass across the field when the angle is clear.', 'Put 6 of 10 attempts into the intended lane.', '5A61-5289-FD96-5884', 'Lethamyr', otherPackSource],
  ['early-choice', 'Choose challenge, delay, or leave', 'Game sense', 7, 'Replay', 'Pause before five 50/50s. Record ball speed, the nearest opponent, and which teammate can cover the next touch. Predict the best choice before watching the play.', 'Explain the next two touches for at least four decisions.'],
  ['backboard', 'Read and clear the backboard', 'Defense', 8, 'Custom Training', 'Start between your net and the bounce. Leave the wall early enough to meet the ball before it drops across the goal and direct your clear into a side lane.', 'Clear 7 of 10 read attempts away from the middle.', 'B1BB-45DA-0741-FB32', 'Droogans', packSource],
  ['air-roll', 'Air-roll only for the contact', 'Aerials', 7, 'Custom Training', 'Use a straight takeoff and roll late to choose a useful striking surface. End the roll after the hit and land pointed along your exit route.', 'Put 6 of 10 attempts on the intended side of the net.', '8D13-FFB7-AC37-7089', 'nicnac63', packSource],
  ['second-man', 'Balance second-man spacing', 'Game sense', 8, 'Replay', 'Track the first player during a replay. Pause at five turnovers and measure whether you could cover both the next pass and the counter. Mark any time you crossed the ball line too early.', 'Find two spacing adjustments and test one in your next session.'],
  ['air-dribble', 'Make the first wall touch playable', 'Aerials', 9, 'Custom Training', 'Match the ball’s speed up the wall. Separate it with a light first touch and make a small correction before boosting. Pick a finish or an exit before committing.', 'Keep control through the first two airborne touches on 6 of 10 attempts.', 'D74D-FB19-06F3-CC67', 'WayProtein', packSource],
  ['kickoff', 'Build a repeatable kickoff', 'Recoveries', 8, 'Custom Training', 'Practice every common spawn. Reach the ball with the front of the car and preserve an exit route. Prioritize reliable contact before increasing approach speed.', 'Make 8 of 10 clean contacts from your two least comfortable spawns.', 'BFAA-45A5-7A56-73CC', 'VaporGB', packSource],
  ['possession', 'Keep the next touch', 'Control', 8, 'Free Play', 'Alternate a catch, a controlled wall exit, and a low 50/50 against an imagined challenge. After each touch, find a route to the next ball without taking a corner boost.', 'End 7 of 10 sequences with a playable next touch.'],
  ['redirect', 'Redirect with an exit route', 'Aerials', 9, 'Custom Training', 'Take off along the pass and judge the goal angle before contact. Adjust one axis at a time and recover through the fastest safe landing route.', 'Finish or pass with intent on 7 of 10 balls.', '24A2-849A-610E-C67C', 'Millennium', packSource],
  ['low-boost', 'Defend on low boost', 'Defense', 9, 'Free Play', 'Turn unlimited boost off. Take a short pad route, then trigger a shot with Defend Shot. Save into a side lane and keep moving instead of resetting immediately.', 'Cover 7 of 10 shots without detouring for a full boost.'],
  ['forced-errors', 'Review what the opponent forced', 'Game sense', 10, 'Replay', 'Tag each goal against as a rushed touch, lost challenge, spacing error, or forced save. Watch the eight seconds before the goal and choose one recurring decision to train.', 'Bring one specific cue into three games and log whether it changed the play.'],
  ['variable-finishes', 'Finish under changing pressure', 'Shooting', 10, 'Custom Training', 'Choose an existing shooting pack and vary the starting angle using Training settings. Before each attempt, call the opening and pick a placed finish, a pass, or a controlled reset.', 'Make a useful decision and controlled recovery on 8 of 10 starts.'],
  ['tempo', 'Change the tempo without giving up the ball', 'Control', 10, 'Free Play', 'Alternate fast entries with one deliberate slow possession touch. Repeat from both sides and from a wall bounce. Finish with a safe exit when the angle is poor.', 'Make 8 of 10 sequences end in a shot, a clear, or controlled possession.'],
  ['ssl-review', 'Review a high-pressure replay', 'Game sense', 10, 'Replay', 'Review one close game from both sides. Freeze on fast transitions and note how early you recognized the danger, how much boost you had, and whether you kept a safe second option.', 'Write one cue, one drill, and one replay timestamp to revisit after five games.'],
  ['safe-outlet', 'Build a safe outlet under pressure', 'Control', 9, 'Free Play', 'Carry the ball across your defensive third with limited boost. After a wall bounce, call a safe outlet and touch toward that lane. Recover across small pads while tracking the middle.', 'Direct 8 of 10 first touches into the lane you called and be ready for a follow-up.'],
  ['challenge-pressure', 'Force the next touch', 'Game sense', 10, 'Replay', 'Review five times you approached a controlled ball. Pause at the first sign the opponent committed. On each clip, choose a line that blocks their strongest touch and leaves you a route home.', 'Predict the opponent’s next touch on 4 of 5 clips and test the approach in three matches.'],
  ['boost-transition', 'Protect space during boost recovery', 'Recoveries', 8, 'Free Play', 'Start with 24 boost and collect pads while following a changing ball route. Alternate moving with the ball and turning back to your net while staying near the center lane.', 'Complete five 20-second sequences without corner boost or a full stop.'],
  ['third-touch', 'Predict the third touch', 'Game sense', 12, 'Replay', 'Choose a high-speed neutral exchange. Pause before the first touch, predict the receiver and their likely outlet, then advance through the first two touches and reassess.', 'Predict the receiver and open lane in three of five clips. Discuss one miss with a teammate.'],
  ['backboard-counter', 'Clear into a transition lane', 'Defense', 10, 'Free Play', 'Use a high ball to start a backboard defense. Decide whether to absorb the bounce or clear into a side lane. Follow the clear through pads at the pace of the ball.', 'End 7 of 10 attempts with a clean first clear and a playable follow-up or safe reset.'],
  ['second-option', 'Finish with a second option', 'Shooting', 10, 'Free Play', 'Start from three wall angles. Call a near-post or far-post shot and one possession outlet. Bail out to the outlet as soon as the shot angle closes.', 'Choose a useful outcome on 8 of 10 trials and recover without turning across the ball lane.'],
  ['team-exits', 'Design a shared exit plan', 'Game sense', 12, 'Replay', 'Review a team replay and mark the first exit on five failed attacks. For each clip, assign a pressure player, central outlet, and last cover. Take one shared cue into scrims.', 'Agree on the nearest threat and exit responsibilities on at least four clips.'],
  ['scrim-review', 'Review an opponent’s adjustment', 'Game sense', 15, 'Replay', 'Compare the first and last games in a series. Count how often the opponent challenged immediately, turned out, or waited behind their teammate. Pick one adjustment you can test next set.', 'Find two repeated responses with timestamps and test one counter in the next scrim.'],
  ['pressure-reset', 'Reset execution between games', 'Control', 10, 'Free Play', 'After a demanding set, take a short pause and choose one mechanical cue. Repeat a simple reception, exit, and finish from both sides. Log misses by setup, contact, or recovery.', 'Repeat your baseline set at match pace with seven clean sequences out of ten.'],
];

export const drills = Object.fromEntries(drillRows.map(([id, title, skill, minutes, mode, instructions, target, code, author, source]) =>
  [id, { id, title, skill, minutes, mode, instructions, target, code, author, source: source || (mode === 'Free Play' ? freePlay : null) }]));

export const stages = [
  { id: 'unranked', rank: 'Unranked', title: 'Learn the field', target: 'Bronze', focus: 'Control the car and make intentional contact before you add speed.', drills: ['contact', 'landings', 'basic-rotation'], ready: 'Finish your placements and leave each defensive play facing the ball or your net.' },
  { id: 'bronze', rank: 'Bronze', title: 'Make your touches count', target: 'Silver', focus: 'Move on purpose, hit the middle of the ball, and keep an open line back to the net.', drills: ['contact', 'frontpost', 'basic-rotation'], ready: 'Put seven shots on target out of ten and direct basic saves away from center.' },
  { id: 'silver', rank: 'Silver', title: 'Recover and defend', target: 'Gold', focus: 'Return on small pads, land cleanly, and keep basic clears out of the middle.', drills: ['landings', 'pad-route', 'frontpost'], ready: 'Recover on your wheels and return goal side without relying on corner boost.' },
  { id: 'gold', rank: 'Gold', title: 'Convert the open chances', target: 'Platinum', focus: 'Add reliable shot placement, controlled catches, and simple aerial contacts.', drills: ['powershots', 'dribble', 'low-aerial'], ready: 'Place routine shots and keep possession when you are given space.' },
  { id: 'platinum', rank: 'Platinum', title: 'Read the second touch', target: 'Diamond', focus: 'Shadow safely and commit when your team can cover the play behind you.', drills: ['shadow', 'backpost', 'early-choice'], ready: 'Explain why you challenged, delayed, or left the ball in three consecutive replay examples.' },
  { id: 'diamond', rank: 'Diamond', title: 'Defend the transition', target: 'Champion', focus: 'Get backboard clears out early and cover the counter when your teammate attacks.', drills: ['backboard', 'air-roll', 'second-man'], ready: 'Make clean side clears under pressure and stay useful as second player through a turnover.' },
  { id: 'champion', rank: 'Champion', title: 'Turn pressure into possession', target: 'Grand Champion', focus: 'Build a repeatable kickoff and make your first touches playable under a faster challenge.', drills: ['kickoff', 'possession', 'air-dribble'], ready: 'Keep the ball or make a safe exit in at least six contested sequences across a session.' },
  { id: 'grand-champion', rank: 'Grand Champion 1', title: 'Win small advantages', target: 'Grand Champion 2', focus: 'Make your reads reliable at speed and defend efficiently on low boost.', drills: ['redirect', 'low-boost', 'forced-errors'], ready: 'Review three close games, identify a recurring decision, and demonstrate a better option in your next set.' },
  { id: 'gc2', rank: 'Grand Champion 2', title: 'Close space without overcommitting', target: 'Grand Champion 3', focus: 'Connect useful pressure, boost economics, and safe exits.', drills: ['safe-outlet', 'challenge-pressure', 'boost-transition'], ready: 'Show a safer route on four replay examples where you applied first pressure.' },
  { id: 'gc3', rank: 'Grand Champion 3', title: 'Play the third touch', target: 'Supersonic Legend', focus: 'See likely reactions early and keep your second option under speed.', drills: ['third-touch', 'backboard-counter', 'second-option'], ready: 'Apply one prediction cue across five close matches and review why it worked.' },
  { id: 'ssl', rank: 'Supersonic Legend', title: 'Maintain SSL consistency', target: 'Professional', focus: 'Keep your decisions consistent against unfamiliar reads, speeds, and opponents.', drills: ['variable-finishes', 'tempo', 'ssl-review'], ready: 'Use one replay cue each session and test your execution across varied matchups.' },
  { id: 'pro', rank: 'Professional', title: 'Build a repeatable team system', target: 'Professional', focus: 'Share decision rules for pressure, exits, and adaptation across a series.', drills: ['team-exits', 'scrim-review', 'pressure-reset'], ready: 'Collect a full scrim set, document one repeatable adjustment, then measure its effect in a follow-up series.' },
];
export const playlists = {
  duel: { label: '1v1 Duel', cue: 'Before challenging, check whether you can cover the next touch if the 50/50 goes past you.' },
  doubles: { label: '2v2 Doubles', cue: 'As second player, stay close enough to collect a loose ball and far enough back to cover the counter.' },
  standard: { label: '3v3 Standard', cue: 'When you are last back, cover the threat to net and let a teammate lead the challenge when possible.' },
  quads: { label: '4v4 Quads', cue: 'Before entering a crowded lane, check which teammate can take a cleaner touch and keep an outlet to the other side.' },
  hoops: { label: 'Hoops', cue: 'Set up the second touch above the rim and keep one teammate able to contest the opposite wall exit.' },
  rumble: { label: 'Rumble', cue: 'Before an aggressive challenge, consider which active power-up could turn possession into a direct threat.' },
  dropshot: { label: 'Dropshot', cue: 'Cover vulnerable tiles first, then focus your attack on a section you can open and hit again.' },
  snowday: { label: 'Snow Day', cue: 'Keep the puck moving around the wall and cover the emerging center lane before committing a second player.' },
  tournament: { label: 'Tournament', cue: 'Agree on kickoff and overtime roles before the series and change one shared cue between games.' },
  rotating: { label: 'Rotating playlist', cue: 'Identify which mode rule changes possession most and use a short set to practice the highest-impact adjustment.' },
};

export const workshopMaps = [
  { id: 'lava-rings', title: 'Lava Rings', author: 'Lethamyr', skill: 'Aerials', difficulty: 'Intermediate–advanced', minutes: 20,
    url: 'https://lethamyr.com/maps/45', alternative: 'low-aerial', benchmark: 'Record your highest clean gate count and time to the same checkpoint on another day.' },
  { id: 'medieval-rings', title: 'Medieval Rings', author: 'Lethamyr', skill: 'Aerials', difficulty: 'Advanced', minutes: 25,
    url: 'https://lethamyr.com/maps/145', alternative: 'air-roll', benchmark: 'Run the same opening section without constant air roll. Compare attempts against a run with directional roll.' },
  { id: 'dribble-challenge-remastered', title: 'Dribbling Challenge 1 Remastered', author: 'Lethamyr', skill: 'Control', difficulty: 'Advanced', minutes: 20,
    url: 'https://lethamyr.com/maps/139', alternative: 'dribble', benchmark: 'Choose a checkpoint and count clean carries to the same point on three runs.' },
];

export const skills = [...new Set(Object.values(drills).map((drill) => drill.skill))];
export const stageIndex = (id) => stages.findIndex((stage) => stage.id === id);

export function practiceBlocks(minutes) {
  const warmup = Math.min(7, Math.max(3, Math.round(minutes * .2)));
  const review = Math.min(10, Math.max(2, Math.round(minutes * .16)));
  const training = Math.round((minutes - warmup - review) * .48);
  return [warmup, training, minutes - warmup - review - training, review];
}

export function focusDrill(stage, skill) {
  if (!skill || stage.drills.some((id) => drills[id].skill === skill)) return null;
  const current = stageIndex(stage.id);
  for (let index = current; index >= Math.max(0, current - 2); index--) {
    const id = stages[index].drills.find((id) => drills[id].skill === skill);
    if (id) return drills[id];
  }
  return Object.values(drills).find((drill) => drill.skill === skill) || null;
}
