# Aturan R8 untuk dependency yang membawa anotasi opsional.
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**
-dontwarn javax.annotation.concurrent.**
-dontwarn com.google.api.client.**
-dontwarn org.joda.time.**
-dontwarn org.joda.convert.**

# flutter_secure_storage -> Tink
-keep class com.google.crypto.tink.** { *; }
