const ws = new WebSocket('ws://localhost:4000/ws?matchId=demo&since=0');
ws.onmessage = (e) => {
  const b = JSON.parse(e.data);
  console.log(b.seq, `${b.over_no}.${b.ball_no}`, b.batter, b.runs + b.extras, b.wicket ? 'WICKET' : '');
};