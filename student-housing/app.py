"""
Student Housing & Tiffin Finder - Flask Backend
Run: python app.py
"""

from flask import Flask, render_template, request, jsonify, redirect, url_for
import sqlite3
import os

app = Flask(__name__)
DB_PATH = "listings.db"

# ─── Database Setup ───────────────────────────────────────────────────────────

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS listings (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            category  TEXT NOT NULL,       -- 'housing' or 'tiffin'
            name      TEXT NOT NULL,
            area      TEXT NOT NULL,
            city      TEXT NOT NULL,
            university TEXT,
            price     REAL NOT NULL,
            room_type TEXT,                -- single / shared / n/a
            food_type TEXT,                -- veg / non-veg / both / n/a
            contact   TEXT NOT NULL,
            rating    REAL DEFAULT 0,
            maps_link TEXT,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()

    # Seed sample data if table is empty
    count = conn.execute("SELECT COUNT(*) FROM listings").fetchone()[0]
    if count == 0:
        sample = [
            ("housing","Green Valley PG","Kothrud","Pune","Savitribai Phule Pune University",6500,"single","veg","+91 98765 43210",4.5,"https://maps.google.com","Fully furnished, Wi-Fi, meals included"),
            ("housing","Sunrise Hostel","Hadapsar","Pune","MIT College of Engineering",4800,"shared","non-veg","+91 91234 56789",4.1,None,"24/7 security, near bus stop"),
            ("housing","Royal Rooms","Shivajinagar","Pune","Fergusson College",7200,"single","veg","+91 99887 65432",4.7,"https://maps.google.com","AC rooms, parking, laundry"),
            ("housing","Student Inn","Andheri West","Mumbai","University of Mumbai",8500,"shared","both","+91 98000 12345",3.9,None,"Metro accessible, common kitchen"),
            ("housing","Campus Corner PG","Koramangala","Bangalore","Christ University",7800,"single","veg","+91 80900 11223",4.3,"https://maps.google.com","Meals, Wi-Fi, housekeeping"),
            ("tiffin","Maa ka Tiffin","Kothrud","Pune","Savitribai Phule Pune University",2500,"n/a","veg","+91 77665 44332",4.8,"https://maps.google.com","Home-style Maharashtrian food, monthly subscription"),
            ("tiffin","FoodBox Express","Hadapsar","Pune","MIT College of Engineering",2200,"n/a","non-veg","+91 88776 55443",4.2,None,"Lunch + Dinner, 30-day plan"),
            ("tiffin","Healthy Bites","Shivajinagar","Pune","Fergusson College",1800,"n/a","veg","+91 99000 77888",4.6,"https://maps.google.com","Low-oil cooking, diet plans available"),
            ("tiffin","Spice Route Tiffin","Andheri","Mumbai","University of Mumbai",3000,"n/a","both","+91 90000 22334",4.0,None,"North + South Indian combo, weekly menu"),
            ("tiffin","Ghar Jaisa Khana","Koramangala","Bangalore","Christ University",2800,"n/a","veg","+91 70011 88990",4.5,"https://maps.google.com","4 items per meal, home delivery"),
        ]
        conn.executemany("""
            INSERT INTO listings (category,name,area,city,university,price,room_type,food_type,contact,rating,maps_link,description)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
        """, sample)
        conn.commit()
    conn.close()

# ─── Routes ───────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/add-listing", methods=["GET", "POST"])
def add_listing():
    if request.method == "POST":
        data = request.form
        conn = get_db()
        conn.execute("""
            INSERT INTO listings (category,name,area,city,university,price,room_type,food_type,contact,rating,maps_link,description)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
        """, (
            data.get("category"),
            data.get("name"),
            data.get("area"),
            data.get("city"),
            data.get("university"),
            float(data.get("price", 0)),
            data.get("room_type", "n/a"),
            data.get("food_type", "n/a"),
            data.get("contact"),
            float(data.get("rating", 0)),
            data.get("maps_link", ""),
            data.get("description", ""),
        ))
        conn.commit()
        conn.close()
        return redirect(url_for("index") + "?added=1")
    return render_template("add_listing.html")


@app.route("/get-listings")
def get_listings():
    conn = get_db()
    rows = conn.execute("SELECT * FROM listings ORDER BY rating DESC").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route("/search")
def search():
    q        = request.args
    category = q.get("category", "")
    area     = q.get("area", "").strip()
    city     = q.get("city", "").strip()
    uni      = q.get("university", "").strip()
    min_p    = q.get("min_price", "")
    max_p    = q.get("max_price", "")
    room_t   = q.get("room_type", "")
    food_t   = q.get("food_type", "")
    sort_by  = q.get("sort_by", "rating")

    sql    = "SELECT * FROM listings WHERE 1=1"
    params = []

    if category:
        sql += " AND category = ?"
        params.append(category)
    if area:
        sql += " AND area LIKE ?"
        params.append(f"%{area}%")
    if city:
        sql += " AND city LIKE ?"
        params.append(f"%{city}%")
    if uni:
        sql += " AND university LIKE ?"
        params.append(f"%{uni}%")
    if min_p:
        sql += " AND price >= ?"
        params.append(float(min_p))
    if max_p:
        sql += " AND price <= ?"
        params.append(float(max_p))
    if room_t:
        sql += " AND room_type = ?"
        params.append(room_t)
    if food_t:
        sql += " AND food_type = ?"
        params.append(food_t)

    order = "rating DESC" if sort_by == "rating" else "price ASC"
    sql += f" ORDER BY {order}"

    conn   = get_db()
    rows   = conn.execute(sql, params).fetchall()
    conn.close()
    results = [dict(r) for r in rows]

    if request.headers.get("X-Requested-With") == "XMLHttpRequest":
        return jsonify(results)
    return render_template("results.html", results=results, query=q)


if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=True, port=5001)
