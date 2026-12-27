"""
agent.py - the AI agent of the application.

There is one agent and it has one job: it gets the question of the user and the
schema of the database, and it answers with one SELECT query.
The agent never runs anything. generate_sql() only returns text.
"""

import os
import time

import openai
from openai import OpenAI

from sql_checker import check_read_only

OPENROUTER_URL = "https://openrouter.ai/api/v1"
PROMPT_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "prompts", "system_prompt.txt")


def ask_model(question, schema, api_key, model):
    """Sends the system prompt, the schema and the question to the model. Returns its answer as text."""
    file = open(PROMPT_FILE, "r", encoding="utf-8")
    system_prompt = file.read().strip()
    file.close()

    user_message = "Database schema (MySQL):\n" + schema + "\n\nUser request:\n" + question.strip()

    client = OpenAI(base_url=OPENROUTER_URL, api_key=api_key, timeout=150, max_retries=0)
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        temperature=0,
    )

    # Sometimes OpenRouter answers without any text
    if not response.choices or response.choices[0].message.content is None:
        return ""
    return response.choices[0].message.content


def clean_reply(text):
    """Some models write thinking text or ```sql ... ``` around the query. This keeps only the query."""
    text = text.strip()

    if "</think>" in text:
        text = text.split("</think>")[-1].strip()

    if "```" in text:
        text = text.split("```")[1]            # the part after the first ```
        lines = text.split("\n")
        if lines[0].strip().lower() in ("sql", "mysql"):
            lines = lines[1:]                  # the first line was only the word sql
        text = "\n".join(lines)

    return text.strip()


def generate_sql(question, schema, api_key, model):
    """Asks the agent for a query. Returns a dictionary with "kind":

      "sql"      the agent wrote a read-only SELECT query        (the query is in "sql")
      "message"  the agent answered with a message, not a query  (the text is in "message")
      "invalid"  the answer is not a query that is allowed       ("message" and "reply")
      "error"    the model could not be used                     ("message")
    """
    if api_key == "" or api_key.startswith("PASTE_"):
        return {"kind": "error",
                "message": "The OpenRouter API key is not set. Write your key in the settings "
                           "section of main.py (OPENROUTER_API_KEY) and start the application again."}

    start = time.time()
    reply = None
    tries = 0

    while reply is None:
        tries = tries + 1
        try:
            reply = ask_model(question, schema, api_key, model)

        except openai.RateLimitError as err:
            # Error 429. The daily limit of the key does not go away, so there is no second try
            if "per-day" in str(err):
                return {"kind": "error",
                        "message": "The daily limit of free model requests of this OpenRouter key is reached. "
                                   "Try again after the daily reset, or use a key with credits."}
            # Free models are often busy for a few seconds, so the request is sent again (3 times)
            if tries > 3:
                return {"kind": "error",
                        "message": "The model is busy or the usage limit of the key is reached. "
                                   "Wait a little and click Generate SQL again."}
            time.sleep(3 * tries)

        except openai.AuthenticationError:
            return {"kind": "error",
                    "message": "OpenRouter did not accept the API key. Check OPENROUTER_API_KEY in the settings."}

        except openai.NotFoundError:
            return {"kind": "error",
                    "message": "OpenRouter does not know the model '" + model + "'. Check MODEL_NAME in the settings."}

        except openai.APIConnectionError:
            return {"kind": "error",
                    "message": "Cannot reach OpenRouter, or the model did not answer in time. "
                               "Check the internet connection and click Generate SQL again."}

        except Exception as err:
            return {"kind": "error", "message": "The AI model could not be used: " + str(err)[:300]}

    seconds = round(time.time() - start, 1)

    if reply.strip() == "":
        return {"kind": "error", "message": "The model returned an empty answer. Click Generate SQL again."}

    text = clean_reply(reply)

    # The agent refused: a modification request, or a question the database cannot answer
    if text.upper().startswith("MESSAGE:"):
        return {"kind": "message", "message": text[len("MESSAGE:"):].strip(), "seconds": seconds}

    # The same check that the Run button uses
    allowed, reason = check_read_only(text)
    if allowed:
        return {"kind": "sql", "sql": text, "seconds": seconds}

    return {"kind": "invalid",
            "message": "The agent did not return one read-only SELECT query, so it was not put into the editor. " + reason,
            "reply": text[:1500],
            "seconds": seconds}
