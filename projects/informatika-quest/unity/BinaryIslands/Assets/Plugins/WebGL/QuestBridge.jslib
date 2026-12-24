mergeInto(LibraryManager.library, {
 QuestReportResult: function(pointer) { if (typeof window.QuestUnityEmit === 'function') window.QuestUnityEmit(UTF8ToString(pointer)); },
 QuestReportState: function(pointer) { if (typeof window.QuestUnityState === 'function') window.QuestUnityState(UTF8ToString(pointer)); },
 QuestReportPhoto: function(pointer) { if (typeof window.QuestUnityPhoto === 'function') window.QuestUnityPhoto(UTF8ToString(pointer)); }
});
