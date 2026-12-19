plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val versionText = rootProject.file("../version.json").let { if (it.exists()) it.readText() else "" }
fun jsonInt(text: String, key: String, fallback: Int): Int {
    val m = Regex("\"$key\"\\s*:\\s*(\\d+)").find(text)
    return m?.groupValues?.get(1)?.toIntOrNull() ?: fallback
}
fun jsonStr(text: String, key: String, fallback: String): String {
    val m = Regex("\"$key\"\\s*:\\s*\"([^\"]+)\"").find(text)
    return m?.groupValues?.get(1) ?: fallback
}
val metaVersionCode = jsonInt(versionText, "appVersionCode", 1)
val metaVersionName = jsonStr(versionText, "appVersionName", "1.0.0")
val metaWebPatchVersion = jsonInt(versionText, "webPatchVersion", 1)
val metaRepo = jsonStr(versionText, "repo", "thanhsusan/BeKhamPha")
val metaManifestUrl = "https://raw.githubusercontent.com/$metaRepo/main/remote/update.json"

android {
    namespace = "com.bekhampha.app"
    compileSdk = 35

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = "com.bekhampha.app"
        minSdk = 26
        targetSdk = 35
        versionCode = metaVersionCode
        versionName = metaVersionName
        buildConfigField("int", "WEB_PATCH_VERSION", "$metaWebPatchVersion")
        buildConfigField("String", "GITHUB_REPO", "\"$metaRepo\"")
        buildConfigField("String", "UPDATE_MANIFEST_URL", "\"$metaManifestUrl\"")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
