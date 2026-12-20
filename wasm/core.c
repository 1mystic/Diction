/* Diction core: word alignment (edit distance with backtrace) and spaced-revision scheduling. No libc. */
#define MAXT 400
static int REF[MAXT], HYP[MAXT];
static unsigned char OPS[MAXT * 2 + 4];
static unsigned short D[(MAXT + 1) * (MAXT + 1)];
static int OPN = 0;
static int SCH[3];

int ref_ptr(void) { return (int)(long)REF; }
int hyp_ptr(void) { return (int)(long)HYP; }
int ops_ptr(void) { return (int)(long)OPS; }
int ops_len(void) { return OPN; }
int sched_ptr(void) { return (int)(long)SCH; }
int max_tokens(void) { return MAXT; }

/* Word-level Levenshtein alignment. ops: 0 match, 1 substitution, 2 missed (in ref only), 3 extra (in hyp only). Returns distance. */
int align(int n, int m) {
  if (n > MAXT) n = MAXT;
  if (m > MAXT) m = MAXT;
  int w = m + 1;
  for (int i = 0; i <= n; i++) D[i * w] = (unsigned short)i;
  for (int j = 0; j <= m; j++) D[j] = (unsigned short)j;
  for (int i = 1; i <= n; i++) {
    for (int j = 1; j <= m; j++) {
      int sub = D[(i - 1) * w + (j - 1)] + (REF[i - 1] == HYP[j - 1] ? 0 : 1);
      int del = D[(i - 1) * w + j] + 1;
      int ins = D[i * w + (j - 1)] + 1;
      int b = sub < del ? sub : del;
      D[i * w + j] = (unsigned short)(b < ins ? b : ins);
    }
  }
  int i = n, j = m, k = 0;
  static unsigned char tmp[MAXT * 2 + 4];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      int same = REF[i - 1] == HYP[j - 1];
      if (D[i * w + j] == D[(i - 1) * w + (j - 1)] + (same ? 0 : 1)) { tmp[k++] = same ? 0 : 1; i--; j--; continue; }
    }
    if (i > 0 && D[i * w + j] == D[(i - 1) * w + j] + 1) { tmp[k++] = 2; i--; continue; }
    tmp[k++] = 3; j--;
  }
  OPN = k;
  for (int t = 0; t < k; t++) OPS[t] = tmp[k - 1 - t];
  return D[n * w + m];
}

/* SM-2 style schedule. quality 0..5. Writes SCH = {reps, intervalDays, ease*100}. */
int sched(int reps, int interval, int ease, int q) {
  if (ease < 130) ease = 250;
  if (q < 3) { reps = 0; interval = 1; }
  else {
    reps++;
    if (reps == 1) interval = 1;
    else if (reps == 2) interval = 3;
    else interval = (interval * ease + 50) / 100;
  }
  ease += 10 - (5 - q) * (8 + (5 - q) * 2);
  if (ease < 130) ease = 130;
  SCH[0] = reps; SCH[1] = interval; SCH[2] = ease;
  return interval;
}
