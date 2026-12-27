"""
CS 306 Project Part 2 - Agentic Database Systems (Group 94)
Jedi Order Archives - SQL Assistant

Start the application with:   python main.py
Then open the address that is printed (http://127.0.0.1:5000).
"""

# =====================================================================
#  SETTINGS  -  change only this section
# =====================================================================

# OpenRouter
OPENROUTER_API_KEY = "PASTE_YOUR_OPENROUTER_API_KEY_HERE"
MODEL_NAME = "nvidia/nemotron-3.5-lightning:free"

# MySQL: the read-only account (SELECT permission only), never root
DB_HOST = "localhost"
DB_PORT = 3306
DB_USER = "jedi_reader"
DB_PASSWORD = "PASTE_THE_PASSWORD_OF_THE_READ_ONLY_USER_HERE"
DB_NAME = "jedi_order"

# Address of the user interface (only this computer can open it)
APP_HOST = "127.0.0.1"
APP_PORT = 5000

# =====================================================================
#  END OF SETTINGS
# =====================================================================

import os

from flask import Flask, jsonify, render_template, request

import agent
import database
from sql_checker import check_read_only


def read_env_file():
    """Optional: reads a private .env file that is next to main.py.

    I use it so that my real API key and password are never written in this file.
    Only the key and the database settings can be given there (see .env.example).
    The model name is always the one in the settings section above.
    """
    values = {}
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
    if not os.path.exists(path):
        return values

    file = open(path, "r", encoding="utf-8")
    for line in file:
        line = line.strip()
        if line == "" or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        if value.strip() != "":
            values[name.strip()] = value.strip()
    file.close()
    return values


env = read_env_file()
OPENROUTER_API_KEY = env.get("OPENROUTER_API_KEY", OPENROUTER_API_KEY)

DB_SETTINGS = {
    "host": env.get("DB_HOST", DB_HOST),
    "port": int(env.get("DB_PORT", DB_PORT)),
    "user": env.get("DB_USER", DB_USER),
    "password": env.get("DB_PASSWORD", DB_PASSWORD),
    "database": env.get("DB_NAME", DB_NAME),
}

app = Flask(__name__)


@app.route("/")
def index():
    """The page with the question box, the SQL editor and the results."""
    return render_template("index.html", model=MODEL_NAME)


@app.route("/api/status")
def api_status():
    """Connection box: the MySQL user, its permissions and the tables."""
    status = database.get_status(DB_SETTINGS)
    status["model"] = MODEL_NAME
    return jsonify(status)


@app.route("/api/generate", methods=["POST"])
def api_generate():
    """Generate SQL button: sends the question to the agent. Nothing is executed here."""
    data = request.get_json(silent=True) or {}
    question = str(data.get("question", "")).strip()

    if question == "":
        return jsonify({"ok": False, "kind": "error", "message": "Write a question first."})

    # The agent needs the schema of the real database
    schema, error = database.get_schema(DB_SETTINGS)
    if schema is None:
        return jsonify({"ok": False, "kind": "error",
                        "message": "The schema could not be read for the agent. " + error})

    answer = agent.generate_sql(question, schema, OPENROUTER_API_KEY, MODEL_NAME)
    answer["ok"] = answer["kind"] == "sql"
    answer["model"] = MODEL_NAME
    return jsonify(answer)


@app.route("/api/run", methods=["POST"])
def api_run():
    """Run button: checks the query of the editor and executes it with the read-only account."""
    data = request.get_json(silent=True) or {}
    sql = str(data.get("sql", ""))

    # Only one read-only SELECT statement passes this check
    allowed, reason = check_read_only(sql)
    if not allowed:
        return jsonify({"ok": False, "kind": "rejected", "message": reason})

    result = database.run_query(sql, DB_SETTINGS)
    return jsonify(result)


if __name__ == "__main__":
    print("")
    print("Jedi Order Archives - SQL Assistant (CS 306 Part 2, Group 94)")
    print("MySQL user : " + DB_SETTINGS["user"] + "@" + DB_SETTINGS["host"] + ":" +
          str(DB_SETTINGS["port"]) + " / " + DB_SETTINGS["database"])
    print("Model      : " + MODEL_NAME)
    print("Open this address in your browser:  http://" + APP_HOST + ":" + str(APP_PORT))
    print("Press Ctrl+C to stop the application.")
    print("")
    app.run(host=APP_HOST, port=APP_PORT, debug=False)
