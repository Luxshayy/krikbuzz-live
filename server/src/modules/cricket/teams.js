// Fictional teams and players. Batting order; `bowls` marks the attack.
const squad = (id, name, short, color, players) => ({
  id, name, short, color,
  players: players.map(([n, bowls], i) => ({ id: `${id}-${i + 1}`, name: n, bowls: Boolean(bowls) })),
});

export const DEMO_TEAMS = [
  squad('mum', 'Mumbai Tides', 'MUM', '#3f8cff', [
    ['Arjun Salvi'], ['Kabir Rane'], ['Vihaan Kulkarni'], ['Rehan Shaikh'], ['Dev Mhatre'],
    ['Ishaan Pawar', 1], ['Neil Dsouza', 1], ['Omkar Jadhav', 1], ['Farhan Qureshi', 1], ['Tejas Gawde', 1], ['Yash Bhosle', 1],
  ]),
  squad('del', 'Delhi Comets', 'DEL', '#e8653a', [
    ['Karan Bhatia'], ['Aarav Sethi'], ['Zaid Anwar'], ['Rohan Dagar'], ['Nikhil Tanwar'],
    ['Samar Gill', 1], ['Imran Siddiqui', 1], ['Lakshya Rawat', 1], ['Harsh Vashisht', 1], ['Pranav Negi', 1], ['Aditya Bisht', 1],
  ]),
];
