package com.example

import android.content.Context
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Native Android persistent storage bridge exposed as `window.AndroidBridge`.
 * Stores world save JSON files safely inside app-private internal storage.
 */
class WorldStorageBridge(context: Context) {

  private val worldsDir = File(context.filesDir, "worlds").apply {
    if (!exists()) mkdirs()
  }

  private val validIdRegex = Regex("^[a-zA-Z0-9_-]{1,40}$")
  private val maxPayloadBytes = 5 * 1024 * 1024 // 5 MB safety limit

  private fun safeFile(rawId: String): File? {
    if (!validIdRegex.matches(rawId)) return null
    val target = File(worldsDir, "$rawId.json")
    return try {
      if (target.canonicalFile.parentFile == worldsDir.canonicalFile) target else null
    } catch (_: Exception) {
      null
    }
  }

  @JavascriptInterface
  fun listWorlds(): String {
    val array = JSONArray()
    val files = worldsDir.listFiles { f -> f.isFile && f.name.endsWith(".json") } ?: return "[]"
    for (file in files) {
      try {
        val obj = JSONObject(file.readText(Charsets.UTF_8))
        val meta = JSONObject()
        meta.put("id", obj.optString("id", file.nameWithoutExtension))
        meta.put("name", obj.optString("name", "Saved World"))
        meta.put("seed", obj.optLong("seed", 0L))
        meta.put("updatedAt", obj.optLong("updatedAt", file.lastModified()))
        meta.put("modifiedBlocks", obj.optInt("modifiedBlocks", 0))
        array.put(meta)
      } catch (_: Exception) {
        // Skip corrupted entries
      }
    }
    return array.toString()
  }

  @JavascriptInterface
  fun saveWorld(id: String, json: String): Boolean {
    val target = safeFile(id) ?: return false
    if (json.toByteArray(Charsets.UTF_8).size > maxPayloadBytes) return false
    return try {
      // Validate well-formed JSON before writing
      JSONObject(json)
      val tmp = File(worldsDir, "$id.json.tmp")
      tmp.writeText(json, Charsets.UTF_8)
      if (target.exists()) target.delete()
      tmp.renameTo(target)
    } catch (_: Exception) {
      false
    }
  }

  @JavascriptInterface
  fun loadWorld(id: String): String? {
    val target = safeFile(id) ?: return null
    if (!target.exists() || !target.isFile) return null
    return try {
      target.readText(Charsets.UTF_8)
    } catch (_: Exception) {
      null
    }
  }

  @JavascriptInterface
  fun deleteWorld(id: String): Boolean {
    val target = safeFile(id) ?: return false
    return try {
      !target.exists() || target.delete()
    } catch (_: Exception) {
      false
    }
  }
}
