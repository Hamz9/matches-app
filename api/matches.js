let cache = { t: 0, data: null };

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const status = (s, utc) => {
  if (["IN_PLAY", "PAUSED"].includes(s)) return "live";
  if (s === "FINISHED") return "done";
  if (["SCHEDULED", "TIMED"].includes(s))
    return Date.now() - new Date(utc) > 150 * 60 * 1000 ? "done" : "next";
  return "other";
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate");
  if (cache.data && Date.now() - cache.t < 60000) return res.status(200).json(cache.data);
  try {
    const url = `https://api.football-data.org/v4/matches?dateFrom=${day(-1)}&dateTo=${day(3)}`;
    const r = await fetch(url, { headers: { "X-Auth-Token": process.env.FOOTBALL_DATA_KEY } });
    if (!r.ok) throw new Error("upstream " + r.status);
    const j = await r.json();
    const data = j.matches
      .map((m) => ({
        id: m.id,
        league: m.competition.name,
        le: m.competition.emblem,
        status: status(m.status, m.utcDate),
        utc: m.utcDate,
        a: m.homeTeam.shortName || m.homeTeam.name,
        ac: m.homeTeam.crest,
        as: m.score.fullTime.home,
        b: m.awayTeam.shortName || m.awayTeam.name,
        bc: m.awayTeam.crest,
        bs: m.score.fullTime.away,
      }))
      .filter((m) => m.status !== "other");
    cache = { t: Date.now(), data };
    res.status(200).json(data);
  } catch (e) {
    if (cache.data) return res.status(200).json(cache.data);
    res.status(502).json({ error: e.message });
  }
};
