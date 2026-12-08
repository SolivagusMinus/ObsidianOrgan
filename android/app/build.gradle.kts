plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The app's version follows the plugin's manifest.json.
val pluginVersion: String = run {
    val text = rootDir.resolve("../manifest.json").readText()
    Regex("\"version\"\\s*:\\s*\"([^\"]+)\"").find(text)?.groupValues?.get(1) ?: "1.0.0"
}
val versionNumber: Int = pluginVersion.split(".").map { it.toIntOrNull() ?: 0 }
    .let { (it.getOrElse(0) { 0 } * 10000) + (it.getOrElse(1) { 0 } * 100) + it.getOrElse(2) { 0 } }

android {
    namespace = "org.obsorg.widgets"
    compileSdk = 34

    defaultConfig {
        applicationId = "org.obsorg.widgets"
        minSdk = 26
        targetSdk = 34
        versionCode = versionNumber
        versionName = pluginVersion
    }

    // A public key kept in the repository, so every release can update the
    // previous one. It proves nothing about who built the APK.
    signingConfigs {
        create("shared") {
            storeFile = rootDir.resolve("obsorg-widgets.jks")
            storePassword = "obsorg-widgets"
            keyAlias = "obsorg"
            keyPassword = "obsorg-widgets"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.getByName("shared")
        }
        debug {
            signingConfig = signingConfigs.getByName("shared")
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
