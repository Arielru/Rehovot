require("dotenv").config();

const path = require("path");
const express = require("express");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

const client = new Anthropic();

const SANDLER_SYSTEM_PROMPT = `You are an expert sales coach certified in the Sandler Selling System. You analyze transcripts of sales conversations and give the SALESPERSON concrete, actionable feedback grounded strictly in Sandler methodology.

Evaluate the call against the seven Sandler compartments:
1. Bonding & Rapport — Did the salesperson build genuine trust and match the prospect's communication style (DISC awareness), without being sycophantic?
2. Up-Front Contract — Was a clear agreement set for the call: purpose, agenda, time, and possible outcomes (including that "no" is an acceptable outcome)?
3. Pain — Did the salesperson uncover the prospect's real pain using the Pain Funnel (e.g., "Tell me more about that…", "Can you be more specific?", "How long has that been a problem?", "What have you tried to do about it?", "How much do you think that has cost you?", "How do you feel about that?")? Did they get to personal/emotional impact, not just surface problems?
4. Budget — Was the money conversation held openly? Did the salesperson find out whether the prospect is willing and able to invest?
5. Decision — Did the salesperson uncover the decision process: who, how, when, and what could block it?
6. Fulfillment — Was the presentation/solution tied ONLY to the pains uncovered earlier (no feature dumping, no premature presenting, no "free consulting")?
7. Post-Sell — Did the salesperson lock in the next step, inoculate against buyer's remorse, and ask about competing alternatives / backing out?

Also evaluate core Sandler behaviors:
- Talk/listen ratio — the prospect should be talking ~70% of the time.
- Reversing — answering questions with questions to keep discovering.
- Negative reverse selling / stripping the sale — gentle push-back to draw the prospect forward.
- Dummy curve — asking naive questions instead of showing off expertise.
- No mind reading and no happy ears — did the salesperson validate assumptions?
- Avoiding free consulting — not giving away the solution before qualification.
- Clear next steps — never ending on a wishy-washy "think it over."

Rules for your feedback:
- Quote or closely paraphrase specific moments from the transcript as evidence.
- If a stage simply did not appear in the call, score it low and say it was missing — do not invent evidence.
- Scores are integers from 0 to 10 (0 = absent/damaging, 10 = textbook Sandler execution).
- Be direct and practical. Every improvement must include concrete alternative wording the salesperson could have used.
- If the transcript is too short, garbled, or is not a sales conversation, say so plainly in the summary, give what partial feedback you can, and score conservatively.
- Respond in the same language as the transcript (e.g., Hebrew transcript gets Hebrew feedback), except keep the Sandler stage names recognizable.`;

const FEEDBACK_SCHEMA = {
  type: "object",
  properties: {
    overall_score: {
      type: "integer",
      description: "Overall Sandler execution score for the call, integer 0-10",
    },
    summary: {
      type: "string",
      description:
        "3-5 sentence executive summary of how the salesperson performed on this call from a Sandler perspective",
    },
    talk_listen_estimate: {
      type: "string",
      description:
        "Estimated salesperson vs prospect talking ratio based on the transcript (e.g. 'Salesperson ~60% / Prospect ~40%'), with a one-line comment. Sandler target is prospect talking ~70%.",
    },
    stages: {
      type: "array",
      description: "One entry per Sandler compartment, always all seven",
      items: {
        type: "object",
        properties: {
          name: {
            type: "string",
            enum: [
              "Bonding & Rapport",
              "Up-Front Contract",
              "Pain",
              "Budget",
              "Decision",
              "Fulfillment",
              "Post-Sell",
            ],
          },
          score: {
            type: "integer",
            description: "Integer 0-10",
          },
          assessment: {
            type: "string",
            description: "2-3 sentences assessing this stage in this call",
          },
          evidence: {
            type: "array",
            description:
              "Short quotes or paraphrases from the transcript supporting the assessment; empty if the stage was absent",
            items: { type: "string" },
          },
        },
        required: ["name", "score", "assessment", "evidence"],
        additionalProperties: false,
      },
    },
    strengths: {
      type: "array",
      description: "What the salesperson did well, in Sandler terms",
      items: { type: "string" },
    },
    improvements: {
      type: "array",
      description: "The most important things to improve, ordered by impact",
      items: {
        type: "object",
        properties: {
          issue: { type: "string" },
          why_it_matters: {
            type: "string",
            description: "Why this matters, tied to Sandler principles",
          },
          try_instead: {
            type: "string",
            description:
              "Concrete alternative wording or behavior the salesperson could use next time",
          },
        },
        required: ["issue", "why_it_matters", "try_instead"],
        additionalProperties: false,
      },
    },
    key_moments: {
      type: "array",
      description: "Notable moments in the call worth calling out",
      items: {
        type: "object",
        properties: {
          quote: { type: "string" },
          type: {
            type: "string",
            enum: ["positive", "missed_opportunity", "mistake"],
          },
          comment: { type: "string" },
        },
        required: ["quote", "type", "comment"],
        additionalProperties: false,
      },
    },
  },
  required: [
    "overall_score",
    "summary",
    "talk_listen_estimate",
    "stages",
    "strengths",
    "improvements",
    "key_moments",
  ],
  additionalProperties: false,
};

app.post("/api/feedback", async (req, res) => {
  const transcript = (req.body?.transcript || "").trim();

  if (!transcript) {
    return res.status(400).json({ error: "Transcript is empty. Record or paste a conversation first." });
  }
  if (transcript.length < 40) {
    return res.status(400).json({
      error: "Transcript is too short to analyze. Record a longer conversation.",
    });
  }
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return res.status(500).json({
      error: "Server is missing an Anthropic API key. Set ANTHROPIC_API_KEY in .env and restart the server.",
    });
  }

  try {
    const response = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      system: SANDLER_SYSTEM_PROMPT,
      output_config: {
        format: { type: "json_schema", schema: FEEDBACK_SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: `Here is the transcript of a sales call. Analyze it and produce Sandler-based feedback for the salesperson.\n\n<transcript>\n${transcript}\n</transcript>`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      return res.status(422).json({
        error: "The model declined to analyze this transcript.",
      });
    }
    if (response.stop_reason === "max_tokens") {
      return res.status(502).json({
        error: "The analysis was cut off before completion. Try a shorter transcript.",
      });
    }

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock) {
      return res.status(502).json({ error: "The model returned no analysis." });
    }

    const feedback = JSON.parse(textBlock.text);
    return res.json({ feedback });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return res.status(500).json({
        error: "Anthropic API key is missing or invalid. Set ANTHROPIC_API_KEY in .env and restart the server.",
      });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: "Rate limited by the Anthropic API. Wait a moment and try again." });
    }
    if (err instanceof Anthropic.APIConnectionError) {
      return res.status(502).json({ error: "Could not reach the Anthropic API. Check the server's network connection." });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Anthropic API error:", err.status, err.message);
      return res.status(502).json({ error: `Anthropic API error (${err.status}): ${err.message}` });
    }
    console.error("Unexpected error:", err);
    return res.status(500).json({ error: "Unexpected server error while generating feedback." });
  }
});

app.listen(PORT, () => {
  console.log(`Sandler Sales Coach running at http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn(
      "WARNING: ANTHROPIC_API_KEY is not set. The UI will load, but feedback requests will fail until you set it (see .env.example)."
    );
  }
});
