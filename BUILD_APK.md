# Lifestyle Habits: تطبيق أندرويد مستقل (من غير سيرفر)

التطبيق ده شغّال بالكامل جوه التليفون: قاعدة البيانات (SQLite) والحسابات واللوجيك كله، ومبيحتاجش إنترنت ولا كمبيوتر.
البيانات بتتخزن على التليفون نفسه. الحسابات التجريبية: `demo_u0001` / `demo1234` (أو اعملي حساب جديد).

## الطريقة 1: بناء الـ APK بدون ما تسطّبي حاجة (GitHub)
1. اعملي Repository جديد على GitHub وارفعي محتوى فولدر المشروع ده (من غير node_modules).
2. افتحي تبويب **Actions** > **Build APK** > **Run workflow**.
3. بعد دقايق نزّلي ملف `lifestyle-habits-apk` من الـ Artifacts (جواه `app-debug.apk`).
4. انقليه للتليفون وسطّبيه (فعّلي "Install unknown apps").

## الطريقة 2: Android Studio
1. سطّبي Node.js و Android Studio.
2. في فولدر المشروع: `npm install` ثم `npx cap sync android`
3. `npx cap open android` ثم **Build > Build APK(s)**
4. الملف: `android/app/build/outputs/apk/debug/app-debug.apk`

## ملاحظات
- التوقعات (AI Predictions) مش شغّالة في النسخة دي: موديلات الـ `.pkl` (scikit-learn / XGBoost) مش بتشتغل جوه التليفون، وكمان مش موجودة في الملف اللي بعتيه. باقي الشاشات شغالة كلها.
- لو مسحتي بيانات التطبيق من إعدادات التليفون، بترجع البيانات التجريبية الأصلية.
- ده APK تجريبي (debug). للنشر على Google Play محتاجة توقيع release.
