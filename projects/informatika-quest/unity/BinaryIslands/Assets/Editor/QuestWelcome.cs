using UnityEditor;
using UnityEditor.SceneManagement;
[InitializeOnLoad] public static class QuestWelcome {
 static QuestWelcome(){EditorApplication.delayCall+=()=>{if(EditorApplication.isPlayingOrWillChangePlaymode)return;var scene=EditorSceneManager.GetActiveScene();if(string.IsNullOrEmpty(scene.path)&&scene.rootCount<=2&&System.IO.File.Exists("Assets/Scenes/BinaryIslands.unity"))EditorSceneManager.OpenScene("Assets/Scenes/BinaryIslands.unity");};}
}
