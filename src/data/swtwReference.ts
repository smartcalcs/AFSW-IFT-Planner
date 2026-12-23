export interface SwtwWarmupMovement {
  num: number;
  movement: string;
}

export interface SwtwConditioningLevel {
  level: 'Level I' | 'Level II' | 'Level III';
  totalYards: number;
  segments: [string, string, string, string, string];
}

export interface SwtwRegenItem {
  id: string;
  name: string;
  duration: string;
}

export interface SwtwHrRpeRow {
  zone: string;
  pctLabel: string;
  minPct: number;
  maxPct: number;
  trainingEffect: string;
  talkTest: string;
  rpe: string;
  swatchClass: string;
}

export interface SwtwRirRow {
  rpe: string;
  desiredEffort: string;
  rir: string;
  swatchClass: string;
}

export interface SwtwPerformancePlate {
  dayType: string;
  focus: string;
  breakdown: string[];
  accentClass: string;
}

export interface SwtwHydrationRow {
  colorNumbers: string;
  swatches: string[];
  specificGravity: string;
  individualStatus: string;
  teamStatus: string;
  statusTone: 'green' | 'amber' | 'red' | 'critical';
}

export interface IftOfficialRule {
  order: number;
  event: string;
  restAfter: string;
  gradingStandards: string[];
}

// =============================================================================
// SECTION 1: SWTW PRE-ACCESSIONS MANUAL WARM-UPS (pp. 6-7, verbatim)
// =============================================================================

export const SWTW_RUNNING_WARMUP = {
  title: 'Running Warm-Up',
  sourcePage: 'Manual p. 6',
  instructions:
    'Perform each movement once for a 10 yard distance. Ankle Circles, Hip 90/90 Switches, and Squat Jumps perform in place at the start/end line, before moving onto the next exercise.',
  movements: [
    { num: 1, movement: 'Hip 90/90 Switches x 10 Each' },
    { num: 2, movement: 'Ankle Circles (Right) x 5 Each' },
    { num: 3, movement: 'Ankle Circles (Left) x 5 Each' },
    { num: 4, movement: 'HIGH KNEES' },
    { num: 5, movement: 'CARIOCA RIGHT' },
    { num: 6, movement: 'CARIOCA LEFT' },
    { num: 7, movement: 'SIDE SHUFFLE (RIGHT)' },
    { num: 8, movement: 'SIDE SHUFFLE (LEFT)' },
    { num: 10, movement: 'CROSSOVER JOG (Right)' },
    { num: 11, movement: 'CROSSOVER JOG (LEFT)' },
    { num: 12, movement: 'FORWARD SKIP' },
    { num: 13, movement: 'Back Pedal' },
    { num: 14, movement: 'Knee Hugs' },
    { num: 15, movement: 'Ankle Grab Quad Stretch' },
    { num: 16, movement: 'Elbow to Instep' },
    { num: 17, movement: 'Inch Worm' },
    { num: 18, movement: 'Lateral Lunge (Switch sides every other)' },
    { num: 19, movement: 'Reverse Lunge + Arm Raise' },
    { num: 20, movement: 'Tin Soldier/Hamstring Kick' },
    { num: 21, movement: 'Squat Jumps (Max Height) x 4' },
  ] as SwtwWarmupMovement[],
};

export const SWTW_CRAWL_WARMUP = {
  title: 'Crawl Warm-Up',
  sourcePage: 'Manual p. 6',
  instructions:
    'Perform each movement once for a 10 yard distance. Hip Circles perform in place at the start/end line, before moving onto the next exercise.',
  movements: [
    { num: 1, movement: 'Bear Crawl Hand Pickups (Not Moving) x 6 Each' },
    { num: 2, movement: 'Bear Forward Crawl' },
    { num: 3, movement: 'Elbow to Instep + 2 Rotations (1 to Knee/1 Away Knee)' },
    { num: 4, movement: 'Bear Crawl Sit Through x 4 Each' },
    { num: 5, movement: 'Spiderman Push Up' },
    { num: 6, movement: 'Hip Circles Forward x 6 Each' },
    { num: 7, movement: 'Side Bear Crawl (Left)' },
    { num: 8, movement: 'Hip Circles Backward x 6 Each' },
    { num: 9, movement: 'Side Bear Crawl (Right)' },
    { num: 10, movement: 'Frog Hops' },
    { num: 11, movement: 'Inch Worms' },
    { num: 12, movement: 'Crab Walks (Forward)' },
  ] as SwtwWarmupMovement[],
};

export const SWTW_IN_PLACE_WARMUP = {
  title: 'In-Place Warm-Up',
  sourcePage: 'Manual p. 6',
  instructions:
    'Perform each movement in place from top to bottom for the prescribed repetitions or hold time.',
  movements: [
    { num: 1, movement: 'Glute Bridge 3 Second Hold x 10' },
    { num: 2, movement: 'Hip 90/90 Switches x 10 Each' },
    { num: 3, movement: 'Knee to Wall Touches x 10 Each' },
    { num: 4, movement: 'Reverse Lunge Elbow to Instep + 1 Rotation (To Knee) 5 x Each' },
    { num: 5, movement: 'Bentover Y Raises x 10' },
    { num: 6, movement: 'Curtsey Lunge x 5 Each' },
    { num: 7, movement: 'Bentover T Raises x 10' },
    { num: 8, movement: 'Lateral Lunge x 5 Each' },
    { num: 10, movement: 'Bentover W Raises x 10' },
    { num: 11, movement: 'Squats Holds at the bottom x 30 Seconds' },
    { num: 12, movement: 'Lying Swimmer Raises x 5' },
    { num: 13, movement: 'Squat x 10' },
    { num: 14, movement: 'High Knees x 15 Seconds' },
    { num: 15, movement: 'Butt Kicks x 15 Seconds' },
    { num: 16, movement: 'Front/Back Hops x 10 Seconds' },
    { num: 17, movement: 'Side/Side Hops x 10 Seconds' },
    { num: 18, movement: 'Squat Jumps x 5' },
  ] as SwtwWarmupMovement[],
};

export const SWTW_CONDITIONING_WARMUP = {
  title: 'Conditioning Warm-Up (Levels I–III)',
  sourcePage: 'Manual pp. 6–7',
  instructions:
    'Dynamic warm-up will utilize an entire football field or track, broken up into specific yard segments depending on the level. Starting at the goal-line or finish line, and switching activities at the prescribed distances.',
  movements: [
    { num: 1, movement: 'HIGH KNEES' },
    { num: 2, movement: 'CARIOCA RIGHT' },
    { num: 3, movement: 'CARIOCA LEFT' },
    { num: 4, movement: 'SIDE SHUFFLE (RIGHT)' },
    { num: 5, movement: 'SIDE SHUFFLE (LEFT)' },
    { num: 6, movement: 'CROSSOVER JOG (Right)' },
    { num: 7, movement: 'CROSSOVER JOG (LEFT)' },
    { num: 8, movement: 'FORWARD SKIP' },
  ] as SwtwWarmupMovement[],
  levels: [
    {
      level: 'Level I',
      totalYards: 50,
      segments: [
        'Start Line to 10YD (Move)',
        '10YD to 20YD (Back Pedal)',
        '20YD to 30YD (Move)',
        '30YD to 40YD (Back Pedal)',
        '40YD to 50YD (Move)',
      ],
    },
    {
      level: 'Level II',
      totalYards: 75,
      segments: [
        'Start Line to 15YD (Move)',
        '15YD to 30YD (Back Pedal)',
        '30YD to 45YD (Move)',
        '45YD to 60YD (Back Pedal)',
        '60YD to 75YD (Move)',
      ],
    },
    {
      level: 'Level III',
      totalYards: 100,
      segments: [
        'Start Line to 20YD (Move)',
        '20YD to 40YD (Back Pedal)',
        '40YD to 60YD (Move)',
        '60YD to 80YD (Back Pedal)',
        '80YD to 100YD (Move)',
      ],
    },
  ] as SwtwConditioningLevel[],
};

// =============================================================================
// SECTION 4: COOL-DOWN & REGENERATION (p. 10, verbatim)
// =============================================================================

export const SWTW_REGEN_GUIDANCE =
  'Recovery/regeneration is important to achieve optimal performance and reduce the risk of injury. All exercise reps in the regeneration/cool down are for a MINIMUM number of repetitions or time. The more tissue is tight, or in the case of the foam roller, the more it is uncomfortable; the more appropriate it becomes to be doing these exercises.';

export const SWTW_COOLDOWN_STRETCHES: SwtwRegenItem[] = [
  { id: 'stretch-hip-flexor', name: 'Hip Flexor Stretch', duration: '0:30-1:00' },
  { id: 'stretch-prayer', name: 'Prayer Stretch', duration: '0:30-1:00' },
  { id: 'stretch-scorpion-pec', name: 'Scorpion Pec Stretch', duration: '0:30-1:00' },
  { id: 'stretch-pigeon', name: 'Pigeon Stretch', duration: '0:30-1:00' },
  { id: 'stretch-butterfly', name: 'Butterfly', duration: '0:30-1:00' },
  { id: 'stretch-lying-tspine', name: 'Lying T-Spine Rotation', duration: '0:30-1:00' },
  { id: 'stretch-hip-opener', name: 'Hip Opener Stretch', duration: '0:30-1:00' },
  { id: 'stretch-v', name: 'V Stretch', duration: '0:30-1:00' },
  { id: 'stretch-90-90', name: '90/90 Hip Rotation', duration: '0:30-1:00' },
  { id: 'stretch-wall-calf', name: 'Wall Calf Stretch', duration: '0:30-1:00' },
  { id: 'stretch-sleeper', name: 'Sleeper Stretch', duration: '0:30-1:00' },
];

export const SWTW_AUXILIARY_SOFT_TISSUE: SwtwRegenItem[] = [
  { id: 'aux-fr-calves', name: 'Foam Roll Calves', duration: '0:30-1:00' },
  { id: 'aux-fr-quads', name: 'Foam Roll Quads', duration: '0:30-1:00' },
  { id: 'aux-fr-tfl', name: 'Foam Roll TFL', duration: '0:30-1:00' },
  { id: 'aux-fr-hamstrings', name: 'Foam Roll Hamstrings', duration: '0:30-1:00' },
  { id: 'aux-fr-glutes', name: 'Foam Roll Glutes', duration: '0:30-1:00' },
  { id: 'aux-fr-tspine', name: 'Foam Roll T-Spine', duration: '0:30-1:00' },
  { id: 'aux-fr-lats', name: 'Foam Roll Lats', duration: '0:30-1:00' },
  { id: 'aux-tb-foot', name: 'Tennis Ball to Bottom of Foot', duration: '0:30-1:00' },
  { id: 'aux-tb-pec', name: 'Tennis Ball to Pec', duration: '0:30-1:00' },
  { id: 'aux-tb-post-shoulder', name: 'Tennis Ball to Posterior Shoulder', duration: '0:30-1:00' },
];

// =============================================================================
// SECTION 3: SWTW HR / TALK TEST / RPE (p. 9) & RIR CHART (p. 10)
// =============================================================================

export const SWTW_HR_TALK_RPE_CHART: SwtwHrRpeRow[] = [
  {
    zone: 'Zone 5',
    pctLabel: '90-100% MaxHR',
    minPct: 0.9,
    maxPct: 1.0,
    trainingEffect: 'Maximum Effort',
    talkTest: 'Cannot Talk; Out of Breath',
    rpe: '9.5-10',
    swatchClass: 'bg-red-600 text-white',
  },
  {
    zone: 'Zone 4',
    pctLabel: '80-90% MaxHR',
    minPct: 0.8,
    maxPct: 0.9,
    trainingEffect: 'Anaerobic Threshold',
    talkTest: '1-2 Words at a Time',
    rpe: '8-9',
    swatchClass: 'bg-amber-500 text-slate-950',
  },
  {
    zone: 'Zone 3',
    pctLabel: '70-80% MaxHR',
    minPct: 0.7,
    maxPct: 0.8,
    trainingEffect: 'Aerobic Threshold',
    talkTest: '1-2 Short Sentences',
    rpe: '7-8',
    swatchClass: 'bg-lime-500 text-slate-950',
  },
  {
    zone: 'Zone 2',
    pctLabel: '60-70% MaxHR',
    minPct: 0.6,
    maxPct: 0.7,
    trainingEffect: 'Aerobic Capacity',
    talkTest: 'Conversational Pace',
    rpe: '5-6',
    swatchClass: 'bg-sky-500 text-slate-950',
  },
  {
    zone: 'Zone 1',
    pctLabel: '50-60% MaxHR',
    minPct: 0.5,
    maxPct: 0.6,
    trainingEffect: 'Warm Up',
    talkTest: 'Normal Talking',
    rpe: '4-5',
    swatchClass: 'bg-slate-200 text-slate-950',
  },
];

export const SWTW_RPE_GUIDANCE =
  'The goal is NOT to achieve the highest RPE for every exercise or session, but to accumulate most of training in the 5-8 range and allow your body to adapt slowly over time. Completing all workouts above 8 RPE will increase your risk of injury and reduce your chances of success within the pipeline.';

export const SWTW_RIR_CHART: SwtwRirRow[] = [
  {
    rpe: '9.5 - 10',
    desiredEffort: 'Maximum Effort',
    rir: '0',
    swatchClass: 'bg-red-600 text-white',
  },
  {
    rpe: '8 - 9',
    desiredEffort: 'Very Hard Effort',
    rir: '1-2',
    swatchClass: 'bg-amber-500 text-slate-950',
  },
  {
    rpe: '7 - 8',
    desiredEffort: 'Hard Effort',
    rir: '2-3',
    swatchClass: 'bg-lime-500 text-slate-950',
  },
  {
    rpe: '5 - 6',
    desiredEffort: 'Moderate Effort',
    rir: '4-5',
    swatchClass: 'bg-sky-500 text-slate-950',
  },
  {
    rpe: '4 - 5',
    desiredEffort: 'Easy Effort',
    rir: '6-8',
    swatchClass: 'bg-slate-200 text-slate-950',
  },
  {
    rpe: '1 - 3',
    desiredEffort: 'No Effort',
    rir: '10+',
    swatchClass: 'bg-slate-700 text-slate-100',
  },
];

// =============================================================================
// SECTION 5: NUTRITION, HYDRATION & SLEEP (pp. 11-14, verbatim)
// =============================================================================

export const SWTW_NUTRITION_GUIDELINES = [
  {
    title: '1. Eat Every 3-6 Hours',
    body: 'When your physical training increases, so does your body’s requirement for energy (calories). If you are not in the habit of eating breakfast, you must train your gut to accept a larger volume of food at the beginning and throughout your day. Start training your gut now and finding the combinations or types of foods that sit comfortably during training within 20-60 minutes of finishing a meal.',
  },
  {
    title: '2. Support Your Performance with Wholesome Food Choices',
    body: 'Include more whole foods/home cooked meals whenever possible versus fast food and packaged-convenience foods, which sabotage performance. Packaged foods may also lack internal moisture (water) to aid in shelf-life and can lead to more rapid dehydration during exercise than consuming whole foods.',
  },
  {
    title: '3. Good Aesthetics Do Not Always Mean Great Performance',
    body: 'Focus on completing your recommended training and eating the foods that support performance. Even if you think you need to lose weight, you must still eat enough food to spare muscle and support training adaptation. See a qualified Registered Dietitian or physician if your bodyweight is a concern.',
  },
];

export const SWTW_FOOD_GROUPS = [
  {
    label: 'Carbohydrate-Rich Foods',
    items:
      'Yogurt, fruit, hot or cold cereal, milk/chocolate milk, potatoes, peas, corn, beans, bread/tortillas, pasta, rice and quinoa, as well as 100% juice and full strength sports drinks.',
  },
  {
    label: 'Fruits & Vegetables (Color on Your Plate)',
    items:
      'Contain MANY nutrients that are anti-inflammatory, antioxidant, and support healthy metabolism and muscle building.',
  },
  {
    label: 'Lean High-Quality Proteins',
    items: 'Meats, nuts, seeds, and low-fat dairy.',
  },
];

export const SWTW_PERFORMANCE_PLATES: SwtwPerformancePlate[] = [
  {
    dayType: 'Rest / Regen Day',
    focus: '1/2 of your plate full of colorful vegetables & fruits',
    breakdown: [
      '1/2 Plate: Colorful vegetables & fruits',
      '1/4 Plate: Whole grains (oats, rice, pasta, bread, legumes)',
      '1/4 Plate: Lean protein (poultry, lean beef/pork, fish, eggs, low-fat dairy, soy/tofu)',
    ],
    accentClass: 'border-emerald-500/40 bg-emerald-950/20',
  },
  {
    dayType: 'Moderate Training Day',
    focus: 'Quality carbohydrates with whole grains, yogurt, milk & fruit at meals and snacks',
    breakdown: [
      '~1/3 Plate: Whole grains & starchy carbohydrates',
      '~1/3 Plate: Lean protein',
      '~1/3 Plate: Colorful vegetables + fruit & dairy snacks around 1–2 hrs of training',
    ],
    accentClass: 'border-sky-500/40 bg-sky-950/20',
  },
  {
    dayType: 'Hard Training Day',
    focus: '1/2 of your plate full of complex carbohydrates',
    breakdown: [
      '1/2 Plate: Complex carbohydrates (pasta, rice, potatoes, cereal, bread, beans)',
      '1/4 Plate: Lean protein',
      '1/4 Plate: Colorful vegetables + pre/post-session carbohydrate & electrolyte fueling',
    ],
    accentClass: 'border-amber-500/40 bg-amber-950/20',
  },
];

export const SWTW_HYDRATION_CHART: SwtwHydrationRow[] = [
  {
    colorNumbers: 'Color 1',
    swatches: ['#fefce8'],
    specificGravity: '< 1.009',
    individualStatus: 'HYDRATED',
    teamStatus: 'PERFORMANCE READY',
    statusTone: 'green',
  },
  {
    colorNumbers: 'Color 2 – 3',
    swatches: ['#fef9c3', '#fef08a'],
    specificGravity: '1.009 – 1.020',
    individualStatus: 'HYDRATED',
    teamStatus: 'PERFORMANCE READY',
    statusTone: 'green',
  },
  {
    colorNumbers: 'Color 4 – 5',
    swatches: ['#fde047', '#facc15'],
    specificGravity: '1.021 – 1.025',
    individualStatus: 'Mild Dehydration',
    teamStatus: 'SELFISH TEAMMATE',
    statusTone: 'amber',
  },
  {
    colorNumbers: 'Color 6 – 7',
    swatches: ['#eab308', '#ca8a04'],
    specificGravity: '1.026 – 1.030',
    individualStatus: 'Significant Dehydration',
    teamStatus: 'BLATANT DISREGARD FOR YOUR TEAMMATES (AKA BLUE FALCON)',
    statusTone: 'red',
  },
  {
    colorNumbers: 'Color 8',
    swatches: ['#92400e'],
    specificGravity: '> 1.031',
    individualStatus: 'Severe Dehydration',
    teamStatus: 'YOU ARE A BAD AIRMEN',
    statusTone: 'critical',
  },
];

export const SWTW_HYDRATION_GUIDELINES = [
  '1. Monitor your urine color. First void, or the first time you urinate for the day, is an excellent indicator of how well you hydrated the day before. Pale yellow indicates hydrated; darker color indicates more concentrated urine and greater dehydration.',
  '2. Drink steadily and intentionally throughout each day to achieve and maintain a pale-yellow urine color. Larger individuals require more fluids. Water or sports drinks may be used during a workout; water, milk, or 100% juice can be used as rehydration beverages after a workout. Alcohol and energy drinks are NOT hydrating beverages.',
  '3. Eat fruits and vegetables daily. They contain fluid and electrolytes that will assist in rehydration.',
];

export const SWTW_SLEEP_INTRO =
  'It is recommended that most people between the ages of 18-24 get between 7-9 hours of sleep each night to satisfy minimum bodily functions and adaptations to physical training. There is no need to "practice" sleep deprivation or operating on reduced sleep—there is no known benefit to reducing one’s sleep before stressful events.';

export const SWTW_SLEEP_CHECKLIST: string[] = [
  'Making sleep a priority.',
  'Maintaining consistent sleep and wake times each day, including weekends.',
  'Early morning exposure to sunlight, if possible, or bright artificial light.',
  'A regular, scheduled exercise routine, avoiding exercise 2-3 hours before bed.',
  'Avoiding naps late in the day, close to bedtime.',
  'Avoiding technology, bright lights and stimulating activities (video games, movies, etc.) within an hour before planned sleep.',
  'Avoiding caffeine six (6) hours before sleep.',
  'Limiting overall alcohol use.',
  'Not going to bed hungry or having a large meal/serving of fluids before bed.',
  'Ensuring a dark, quiet sleeping environment (approximately 65 degrees Fahrenheit).',
  'Journaling or other activity to make an inventory of important thoughts or events.',
  'Practicing breathing exercises, mindfulness or meditation before bed.',
  'Removing yourself from bed if unable to sleep within 20-30 minutes of laying down and doing something relaxing/quiet in low light until sleepy.',
  'Accepting and understanding that some waking (1-2 times) throughout the night is normal and natural. See step above to help fall back asleep.',
];

export const SWTW_POOR_SLEEP_CONSEQUENCES: string[] = [
  'Trouble focusing on tasks.',
  'Increased hunger for sugary or fatty comfort foods.',
  'Inability to meet physical performance goals.',
  'Feelings of sadness, loneliness or anger that are inappropriate to what is going on at the time.',
  'Problems interpreting situations.',
];

// =============================================================================
// SECTION 6: RUCK TECHNIQUE & BOOT BREAK-IN (p. 15, verbatim)
// =============================================================================

export const SWTW_RUCK_TECHNIQUE = {
  sourcePage: 'Manual p. 15',
  overview:
    'The verb "to ruck" means getting your gear from A to B in a backpack. You will train with a ruck by walking briskly with a load of 20-35 pounds.',
  techniqueBullets: [
    'Weight of body must be kept directly over feet; the sole of the shoe must be placed flat on ground by taking reduced strides at a steady pace. Do not over stride.',
    'When walking cross-country, step over/around obstacles; never step on them.',
    'When traveling up steep slopes, always traverse them; climb in zigzag pattern rather than straight up.',
    'When descending steep slopes, keep the back straight and knees bent to take the shock of each step. Do not lock knees.',
    'Practice walking at a quick, but manageable pace. Do not run with a rucksack as injuries may occur.',
  ],
  bootBreakInBullets: [
    'BMT is allowing recruits to ship with their own boots. Recommend breaking in a pair of boots before starting the training pipeline.',
    'It is important to make sure to begin the process of breaking in boots for pipeline.',
    'Pack weight high and close to the body, wear properly fitting boots/socks, and carry accessible hydration.',
  ],
};

// =============================================================================
// OFFICIAL AETC FORM 1035 IFT SEQUENCE, REST INTERVALS & STRICT FORM RULES
// =============================================================================

export const OFFICIAL_IFT_SEQUENCE_RULES: IftOfficialRule[] = [
  {
    order: 1,
    event: 'Pull-Ups (2:00 Enlisted / 1:00 Officer)',
    restAfter: '2-minute rest before Sit-Ups',
    gradingStandards: [
      'Start from a full dead hang with arms fully extended and feet off the ground (overhand/pronated grip, thumbs around bar).',
      'Pull smoothly until the chin clearly clears the top plane of the bar; lower back to a full dead hang with elbows locked out before initiating the next rep.',
      'No kipping, swinging, bicycle kicking, or resting on the ground; releasing the bar or touching the ground terminates the event.',
    ],
  },
  {
    order: 2,
    event: 'Sit-Ups (2:00)',
    restAfter: '2-minute rest before Push-Ups',
    gradingStandards: [
      'Lie supine with knees bent ~90 degrees, feet held down, fingers interlocked behind the head or hands cupped behind ears/shoulders per proctor brief (no pulling neck).',
      'Raise torso until the base of the neck/elbows clearly reach the vertical/knee plane, then lower until shoulder blades contact the ground.',
      'Resting is permitted only in the UP position; lifting hips off the mat or unclasping hands invalidates the repetition.',
    ],
  },
  {
    order: 3,
    event: 'Push-Ups (2:00)',
    restAfter: '10-minute rest before the Run',
    gradingStandards: [
      'Maintain a rigid plank from head to heels; hands roughly shoulder-width apart.',
      'Lower chest as a single unit until elbows bend to at least 90 degrees (upper arms parallel to the deck), then press smoothly to full elbow lockout.',
      'Rest only in the UP position (arched/piked back permitted briefly without hands/feet leaving the ground or knees touching). Knees touching terminates the event.',
    ],
  },
  {
    order: 4,
    event: 'Timed Run (1.5-mi Enlisted / 3.0-mi Officer)',
    restAfter: '30-minute rest before Water Events (Operator & Officer tracks)',
    gradingStandards: [
      'Completed on a measured track or approved flat course under continuous clock.',
      'Pacing splits must clear the AETC Form 1035 minimum cutoff for the assigned AFSC track (10:20 Operator, 11:00 SERE/EOD, 22:00 Officer 3-mi).',
      'SERE and EOD tracks conclude the IFT after the 1.5-mile run (no water events).',
    ],
  },
  {
    order: 5,
    event: '2 x 25m Underwater Swim (3-Minute Cycles — Pass/Fail)',
    restAfter: 'Brief transition (~3–5 min) before Surface Swim',
    gradingStandards: [
      'Push off the wall (no diving) and swim 25m completely submerged on a single breath; surfacing early or touching the lane line/bottom fails the event.',
      'Completed on strict 3-minute cycles (second 25m begins exactly 3:00 after the start of the first).',
      'SAFETY RULE: NEVER practice breath-holds or underwater swims alone or without a certified lifeguard actively watching; NEVER hyperventilate before submerging.',
    ],
  },
  {
    order: 6,
    event: 'Surface Swim (500m Enlisted & TACPO / 1,500m STO & CRO)',
    restAfter: 'Event Complete — Cool-Down & Hydration',
    gradingStandards: [
      'Freestyle (front crawl), combat side stroke (CSS), or breaststroke permitted without swim aids (no fins, snorkels, or pull buoys; goggles/swimsuit allowed).',
      'Continuous swim in a 25m/50m pool; touch the wall on every turn without standing on the bottom or pulling on lane lines.',
      'Cutoffs: 15:00 New Enlistee (9T5), 12:30 Standard Operator/Prior/Retrain & TACPO, 32:00 STO/CRO (1,500m).',
    ],
  },
];
