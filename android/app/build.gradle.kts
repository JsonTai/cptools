plugins {
    id("com.android.application")
}

android {
    namespace = "com.jsontai.cptools"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.jsontai.cptools"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        resourceConfigurations += listOf("zh", "en")
    }

    signingConfigs {
        create("release") {
            // 由命令行 -P 参数注入，缺失时回退到 debug 签名
            val storePath = (project.findProperty("RELEASE_STORE_FILE") as String?) ?: ""
            if (storePath.isNotEmpty()) {
                storeFile = file(storePath)
                storePassword = project.findProperty("RELEASE_STORE_PASSWORD") as String? ?: ""
                keyAlias = project.findProperty("RELEASE_KEY_ALIAS") as String? ?: ""
                keyPassword = project.findProperty("RELEASE_KEY_PASSWORD") as String? ?: ""
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if ((project.findProperty("RELEASE_STORE_FILE") as String?)?.isNotEmpty() == true) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
}
