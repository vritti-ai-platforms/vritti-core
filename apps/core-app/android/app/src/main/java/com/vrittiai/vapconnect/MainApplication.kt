package com.vrittiai.vapconnect

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.common.assets.ReactFontManager
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(applicationContext, PackageList(this).packages)
  }

  override fun onCreate() {
    super.onCreate()
    // Named as on iOS, with every weight in its own file; a font in assets/fonts only comes in regular and bold
    ReactFontManager.getInstance().addCustomFont(this, "Mona Sans", R.font.mona_sans)
    ReactFontManager.getInstance().addCustomFont(this, "JetBrains Mono", R.font.jetbrains_mono)
    loadReactNative(this)
  }
}
