export const DEMO_MATCH_ID = 'demo';
export const DEMO_TOTAL_OVERS = 10;

export const DEMO_TEAMS = {
  teamA: {
    name: 'Mumbai Challengers',
    shortName: 'MCH',
    color: '#10b981',
    batters: [
      'Rohan Sharma',
      'Karan Verma',
      'Ishan Kulkarni',
      'Surya Nair',
      'Devansh Patel',
      'Hardik Menon',
      'Kabir Rao',
      'Arjun Mehta',
      'Varun Joshi',
      'Siddharth Iyer',
      'Pranav Das',
    ],
    bowlers: [
      'Arjun Mehta',
      'Varun Joshi',
      'Siddharth Iyer',
      'Pranav Das',
      'Hardik Menon',
    ],
  },
  teamB: {
    name: 'Delhi Strikers',
    shortName: 'DST',
    color: '#38bdf8',
    batters: [
      'Aarav Khanna',
      'Nikhil Kapoor',
      'Vikram Malhotra',
      'Rishabh Sen',
      'Aditya Bansal',
      'Kunal Gill',
      'Harsh Tiwari',
      'Yash Thakur',
      'Mohit Chawla',
      'Ankit Yadav',
      'Deepak Rana',
    ],
    bowlers: [
      'Yash Thakur',
      'Mohit Chawla',
      'Ankit Yadav',
      'Deepak Rana',
      'Harsh Tiwari',
    ],
  },
};

export const getTeamSquad = (teamName) => {
  if (teamName === DEMO_TEAMS.teamA.name) return DEMO_TEAMS.teamA;
  if (teamName === DEMO_TEAMS.teamB.name) return DEMO_TEAMS.teamB;
  return {
    name: teamName,
    shortName: teamName.slice(0, 3).toUpperCase(),
    color: '#10b981',
    batters: Array.from({ length: 11 }, (_, i) => `Batter ${i + 1}`),
    bowlers: Array.from({ length: 5 }, (_, i) => `Bowler ${i + 1}`),
  };
};

export const buildInitialDemoMatch = (cycleCount = 0) => {
  const battingTeam = DEMO_TEAMS.teamA;
  const bowlingTeam = DEMO_TEAMS.teamB;

  return {
    matchId: DEMO_MATCH_ID,
    title: 'Mumbai Challengers vs Delhi Strikers',
    format: 'T10',
    totalOvers: DEMO_TOTAL_OVERS,
    venue: 'Krikbuzz Arena, Bengaluru',
    status: 'live',
    teams: {
      teamA: {
        name: DEMO_TEAMS.teamA.name,
        shortName: DEMO_TEAMS.teamA.shortName,
        color: DEMO_TEAMS.teamA.color,
      },
      teamB: {
        name: DEMO_TEAMS.teamB.name,
        shortName: DEMO_TEAMS.teamB.shortName,
        color: DEMO_TEAMS.teamB.color,
      },
    },
    innings: 1,
    battingTeam: battingTeam.name,
    bowlingTeam: bowlingTeam.name,
    target: null,
    score: {
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      extras: {
        wides: 0,
        noballs: 0,
        byes: 0,
        legbyes: 0,
        total: 0,
      },
    },
    firstInningsScore: {
      battingTeam: null,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
    },
    currentPlayers: {
      striker: battingTeam.batters[0],
      nonStriker: battingTeam.batters[1],
      bowler: bowlingTeam.bowlers[0],
    },
    battingCard: [
      {
        name: battingTeam.batters[0],
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: '',
      },
      {
        name: battingTeam.batters[1],
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: '',
      },
    ],
    bowlingCard: [
      {
        name: bowlingTeam.bowlers[0],
        legalBalls: 0,
        overs: '0.0',
        runsConceded: 0,
        wickets: 0,
      },
    ],
    overSummaries: [],
    lastSeq: 0,
    result: null,
    cycleCount,
    lastBallAt: null,
  };
};
