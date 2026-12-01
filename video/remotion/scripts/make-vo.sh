#!/bin/sh
# Draft voice-over with macOS "Majed" (timing reference). Replace vo-N.wav with real recordings later.
cd "$(dirname "$0")/../public/audio" || exit 1
i=0
while IFS= read -r line; do
  i=$((i+1))
  say -v Majed -r 190 --file-format=WAVE --data-format=LEI16@44100 -o "vo-$i.wav" "$line"
  printf "vo-%s %ss\n" "$i" "$(afinfo "vo-$i.wav" | awk '/estimated duration/{printf "%.2f",$3}')"
done <<'TXT'
تخيّل تشوف التيار وهو يمشي داخل السلك!
موقع تفاعلي لمقرر هندسة كهربائية واحد، مبني من الخطة التدريبية المعتمدة.
كل عبارة في وصف المقرر لها وحدة وتجربة وأسئلة: سبع وحدات، ثماني تجارب، وتغطية كاملة.
أمثلة محلولة خطوة بخطوة، ومتحقق منها بمئتين وثمانية وأربعين اختباراً.
وفي المعمل الافتراضي، التيار يتحرك فعلاً. توصّل الأميتر غلط؟ ينبهك قبل ما تخرب الجهاز.
ومساعد اسأل المدرّب يحل مسألتك بالعربي، حتى بدون إنترنت.
حاسبات، واختبارات، وتوثيق للذكاء الاصطناعي.
محمد ساعد الربيعي، الكلية التقنية بالطائف.
TXT
