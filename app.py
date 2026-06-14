from flask import Flask, jsonify
import sqlite3, random

app = Flask(__name__)
DB_NAME = "buses.db"

# Setup DB (only first run)
def init_db():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS buses (
                    id INTEGER PRIMARY KEY,
                    name TEXT,
                    type TEXT CHECK(type IN ('government','private')),
                    route TEXT,
                    lat REAL,
                    lng REAL
                )''')

    # Seed with sample buses (only if empty)
    c.execute("SELECT COUNT(*) FROM buses")
    if c.fetchone()[0] == 0:
        buses = [
            ("Punjab Roadways 101", "government", "Ludhiana-Amritsar", 30.9010, 75.8573),
            ("Punjab Roadways 202", "government", "Patiala-Bathinda", 30.3398, 76.3869),
            ("CityLink Travels", "private", "Jalandhar-Pathankot", 31.3260, 75.5762),
            ("Moga Express", "private", "Moga-Firozpur", 30.8165, 75.1717),
            ("Sangrur Local", "government", "Sangrur-Barnala", 30.2458, 75.8420),
        ]
        c.executemany("INSERT INTO buses (name, type, route, lat, lng) VALUES (?,?,?,?,?)", buses)

    conn.commit()
    conn.close()

@app.route("/api/buses")
def get_buses():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute("SELECT id, name, type, route, lat, lng FROM buses")
    rows = c.fetchall()
    conn.close()

    buses = []
    for r in rows:
        lat, lng = r[4] + random.uniform(-0.01, 0.01), r[5] + random.uniform(-0.01, 0.01)
        buses.append({"id": r[0], "name": r[1], "type": r[2], "route": r[3], "lat": lat, "lng": lng})
    return jsonify(buses)

if __name__ == "__main__":
    init_db()
    app.run(debug=True)
