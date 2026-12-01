# RAG plan: category suggestions

Status: plan only. Do not build yet.
Goal: learn RAG with real data. The app suggests a category and a name for expenses that have no label.

## 1. What we have now

- You label merchants by hand in the label dialog (`public/index.html`, around line 455).
- Each label is saved in `S.meta.labels`:
  - key `k` = `Core.fold(Core.merchantOf(raw))` (folded merchant text)
  - `l` = your name for the merchant
  - `c` = category (must be in `S.meta.cats`)
- `S.meta` is saved as one doc under `users/{uid}/docs/`. The rules allow only your Google account.
- These labels are the examples for RAG. Each label is one example: raw text → name + category.

## 2. How the pipeline works

```
new expense (no label)
   │
   ▼
[1] embed text ──► vector (384 numbers)
   │
   ▼
[2] search: compare with vectors of all labeled examples (cosine)
   │      top 5 most similar examples
   ▼
[3] decide:
     Stage A: vote of top 5 (no AI model)
     Stage B: Gemini gets the expense + top 5 + category list
   │
   ▼
[4] suggestion in UI: category, name, confidence, reason
   │
   ▼
[5] you accept or fix ──► new label ──► new example (loop)
```

## 3. Parts and choices

| Part | Choice | Why |
| --- | --- | --- |
| Embedding model | transformers.js with a small multilingual model (for example `multilingual-e5-small`, 384 dimensions). Pin exact versions when we build. | Runs in the browser. Free. Text stays on the device. Understands Turkish. |
| Vector storage | IndexedDB cache in the browser. Key = label key + model name. | Vectors are cheap to make again. One Firestore doc has a 1 MB limit, and 300 vectors almost fill it. No rules change needed. |
| Search | Brute-force cosine similarity in JavaScript | Some hundreds of examples take less than a few ms. You see the full search logic, not a black box. |
| Decide, Stage A | Weighted vote: each of the top 5 votes for its category with its similarity score | Baseline. Sends nothing out of the device. |
| Decide, Stage B | Gemini through Firebase AI Logic (Gemini Developer API). Answer as JSON. | Works on the Spark plan. Uses App Check, which is already active. No API key in the code. |
| UI | "Öneri" chip in the label dialog and in the "Kategorisiz" list. One click to accept. | Your decision stays final. |

## 4. Prompt for Stage B (draft)

```
You classify credit card expenses into the user's own categories.
Categories: {cats}
Similar expenses the user already labeled:
1. "{raw_1}" → name "{l_1}", category "{c_1}" (similarity {s_1})
...
5. ...
New expense: "{raw}"
Answer only JSON: {"category": one of the categories or null, "name": short name, "confidence": 0..1, "reason": one short sentence}
If no category fits, answer null. Do not make new categories.
```

## 5. Measure (the learning part)

- Hold out 20% of your labels (random, fixed seed). Make suggestions for them as if they had no label.
- Metrics:
  - top-1 accuracy (the suggested category is correct)
  - accuracy when confidence ≥ 0.8, and how many expenses get such a suggestion
  - "null" rate (no suggestion)
- Compare:
  - Stage A, k = 1, 3, 5
  - Stage B with the same k
  - Stage B with no examples (zero-shot). This shows how much the retrieval adds.
- Show the results in a small table in the panel ("RAG testi").

## 6. Privacy and safety

- Stage A sends nothing outside the browser.
- Stage B sends only the merchant text and your category names. It sends no amount, date, card or statement data.
- Gemini Developer API free tier: Google can use the input to improve its products. Before Stage B, add a clear switch "AI önerisi (Google Gemini)" that is off by default.
- Never save a suggestion without your click.
- `firestore.rules` stays the same. The plan needs no new collection.

## 7. Build steps (when we start)

1. [ ] Extract training data: list of `{k, raw example, l, c}` from `S.meta.labels` and the loaded statements.
2. [ ] Load transformers.js in a lazy way (only when the panel or the label dialog opens). Embed all examples. Cache them in IndexedDB.
3. [ ] Cosine search + Stage A vote. Show the suggestion in the label dialog.
4. [ ] Evaluation page with the holdout set (Stage A).
5. [ ] Enable Firebase AI Logic in the console (Gemini Developer API, Spark). Add the off-by-default switch.
6. [ ] Stage B prompt + JSON parse + fallback to Stage A on error.
7. [ ] Compare Stage A, Stage B and zero-shot on the same holdout set.
8. [ ] Bulk mode: suggestions for all "Kategorisiz" expenses, accept one by one.

## 8. Risks and open questions

- The first model download is about some tens of MB. It is cached after that. Check the time on the phone.
- Few labels in a category means weak retrieval for it. The evaluation shows this by category.
- Merchant text is short and noisy ("YEMEKSEPETI*1234 ISTANBUL"). Test the embedding with and without `Core.merchantOf` cleaning.
- Check Firebase AI Logic quotas on Spark before Stage B.
