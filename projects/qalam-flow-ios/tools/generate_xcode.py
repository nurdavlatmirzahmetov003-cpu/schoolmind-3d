from pathlib import Path
import hashlib, json, plistlib, shutil

ROOT=Path(__file__).resolve().parents[1]
IOS=ROOT/'ios'
def uid(name): return hashlib.sha1(name.encode()).hexdigest()[:24].upper()
sources=sorted((IOS/'QalamFlow').glob('*.swift'))
tests=sorted((IOS/'QalamFlowTests').glob('*.swift'))
resources=['Assets.xcassets','PrivacyInfo.xcprivacy']
def quoted(value): return json.dumps(str(value),ensure_ascii=False)
lines=['// !$*UTF8*$!','{','archiveVersion = 1;','classes = {};','objectVersion = 56;','objects = {']
def obj(name,body): lines.append(f'{uid(name)} = {{ {body} }};')
for file in sources+tests:
    name=file.relative_to(IOS).as_posix()
    obj('ref:'+name,f'isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = {quoted(file.name)}; sourceTree = "<group>";')
    obj('build:'+name,f'isa = PBXBuildFile; fileRef = {uid("ref:"+name)};')
for name in resources:
    obj('resource:'+name,f'isa = PBXFileReference; lastKnownFileType = {"folder.assetcatalog" if name.endswith("xcassets") else "text.xml"}; path = {quoted(name)}; sourceTree = "<group>";')
    obj('resource-build:'+name,f'isa = PBXBuildFile; fileRef = {uid("resource:"+name)};')
obj('entitlements','isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = QalamFlow.entitlements; sourceTree = "<group>";')
obj('app-product','isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = QalamFlow.app; sourceTree = BUILT_PRODUCTS_DIR;')
obj('tests-product','isa = PBXFileReference; explicitFileType = wrapper.cfbundle; includeInIndex = 0; path = QalamFlowTests.xctest; sourceTree = BUILT_PRODUCTS_DIR;')
def array(ids): return '('+','.join(uid(i) for i in ids)+',)'
obj('app-group',f'isa = PBXGroup; children = {array(["ref:"+f.relative_to(IOS).as_posix() for f in sources]+["resource:"+r for r in resources]+["entitlements"])}; path = QalamFlow; sourceTree = "<group>";')
obj('tests-group',f'isa = PBXGroup; children = {array(["ref:"+f.relative_to(IOS).as_posix() for f in tests])}; path = QalamFlowTests; sourceTree = "<group>";')
obj('products',f'isa = PBXGroup; children = {array(["app-product","tests-product"])}; name = Products; sourceTree = "<group>";')
obj('root',f'isa = PBXGroup; children = {array(["app-group","tests-group","products"])}; sourceTree = "<group>";')
for target,files in [('app',sources),('tests',tests)]:
    obj(target+'-sources',f'isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = {array(["build:"+f.relative_to(IOS).as_posix() for f in files])}; runOnlyForDeploymentPostprocessing = 0;')
    obj(target+'-frameworks','isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0;')
    obj(target+'-resources',f'isa = PBXResourcesBuildPhase; buildActionMask = 2147483647; files = {array(["resource-build:"+r for r in resources]) if target=="app" else "()"}; runOnlyForDeploymentPostprocessing = 0;')
obj('proxy',f'isa = PBXContainerItemProxy; containerPortal = {uid("project")}; proxyType = 1; remoteGlobalIDString = {uid("app-target")}; remoteInfo = QalamFlow;')
obj('dependency',f'isa = PBXTargetDependency; target = {uid("app-target")}; targetProxy = {uid("proxy")};')
for target,name in [('app','QalamFlow'),('tests','QalamFlowTests')]:
    obj(target+'-target',f'isa = PBXNativeTarget; buildConfigurationList = {uid(target+"-configs")}; buildPhases = {array([target+"-sources",target+"-frameworks",target+"-resources"])}; buildRules = (); dependencies = {array(["dependency"]) if target=="tests" else "()"}; name = {name}; productName = {name}; productReference = {uid(target+"-product")}; productType = "com.apple.product-type.{"application" if target=="app" else "bundle.unit-test"}";')
for scope in ['project','app','tests']:
    for mode in ['Debug','Release']:
        settings={}
        if scope=='project':
            settings={'ALWAYS_SEARCH_USER_PATHS':'NO','CLANG_ENABLE_MODULES':'YES','CLANG_ENABLE_OBJC_ARC':'YES','IPHONEOS_DEPLOYMENT_TARGET':'17.0','SDKROOT':'iphoneos','SWIFT_VERSION':'5.0','SWIFT_OPTIMIZATION_LEVEL':'-Onone' if mode=='Debug' else '-O','DEBUG_INFORMATION_FORMAT':'dwarf' if mode=='Debug' else 'dwarf-with-dsym','ENABLE_TESTABILITY':'YES' if mode=='Debug' else 'NO','SWIFT_ACTIVE_COMPILATION_CONDITIONS':'DEBUG' if mode=='Debug' else ''}
        else:
            settings={'PRODUCT_NAME':'$(TARGET_NAME)','PRODUCT_BUNDLE_IDENTIFIER':'kz.qalamflow.ios'+('.tests' if scope=='tests' else ''),'CODE_SIGN_STYLE':'Automatic','DEVELOPMENT_TEAM':'','GENERATE_INFOPLIST_FILE':'YES','TARGETED_DEVICE_FAMILY':'1','SUPPORTED_PLATFORMS':'iphoneos iphonesimulator','SUPPORTS_MACCATALYST':'NO','MARKETING_VERSION':'1.0.0','CURRENT_PROJECT_VERSION':'1','SWIFT_EMIT_LOC_STRINGS':'YES'}
            if scope=='app':
                settings.update({'ASSETCATALOG_COMPILER_APPICON_NAME':'AppIcon','INFOPLIST_KEY_CFBundleDisplayName':'QalamFlow','INFOPLIST_KEY_LSApplicationCategoryType':'public.app-category.productivity','INFOPLIST_KEY_UIApplicationSceneManifest_Generation':'YES','INFOPLIST_KEY_UILaunchScreen_Generation':'YES','INFOPLIST_KEY_UISupportedInterfaceOrientations':'UIInterfaceOrientationPortrait','INFOPLIST_KEY_UIUserInterfaceStyle':'Light','CODE_SIGN_ENTITLEMENTS':'QalamFlow/QalamFlow.entitlements','LD_RUNPATH_SEARCH_PATHS':'$(inherited) @executable_path/Frameworks'})
            else:
                settings.update({'TEST_HOST':'$(BUILT_PRODUCTS_DIR)/QalamFlow.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/QalamFlow','BUNDLE_LOADER':'$(TEST_HOST)','LD_RUNPATH_SEARCH_PATHS':'$(inherited) @executable_path/Frameworks @loader_path/Frameworks'})
        body=' '.join(f'{k} = {quoted(v)};' for k,v in settings.items())
        obj(scope+'-'+mode,f'isa = XCBuildConfiguration; buildSettings = {{ {body} }}; name = {mode};')
    obj(scope+'-configs',f'isa = XCConfigurationList; buildConfigurations = {array([scope+"-Debug",scope+"-Release"])}; defaultConfigurationIsVisible = 0; defaultConfigurationName = Release;')
obj('project',f'isa = PBXProject; attributes = {{ BuildIndependentTargetsInParallel = YES; LastUpgradeCheck = 1600; TargetAttributes = {{ {uid("app-target")} = {{ CreatedOnToolsVersion = 16.0; }}; {uid("tests-target")} = {{ CreatedOnToolsVersion = 16.0; TestTargetID = {uid("app-target")}; }}; }}; }}; buildConfigurationList = {uid("project-configs")}; compatibilityVersion = "Xcode 14.0"; developmentRegion = kk; hasScannedForEncodings = 0; knownRegions = (kk,en,Base); mainGroup = {uid("root")}; productRefGroup = {uid("products")}; projectDirPath = ""; projectRoot = ""; targets = {array(["app-target","tests-target"])};')
lines+=['};',f'rootObject = {uid("project")};','}']
project=IOS/'QalamFlow.xcodeproj'; project.mkdir(parents=True,exist_ok=True)
(project/'project.pbxproj').write_text('\n'.join(lines),encoding='utf-8')
scheme=project/'xcshareddata'/'xcschemes';scheme.mkdir(parents=True,exist_ok=True)
def ref(target,name): return f'<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{uid(target+"-target")}" BuildableName="{name}" BlueprintName="{name.split(".")[0]}" ReferencedContainer="container:QalamFlow.xcodeproj"/>'
(scheme/'QalamFlow.xcscheme').write_text(f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="1600" version="1.3">
<BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES"><BuildActionEntries><BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">{ref('app','QalamFlow.app')}</BuildActionEntry></BuildActionEntries></BuildAction>
<TestAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv="YES"><Testables><TestableReference skipped="NO">{ref('tests','QalamFlowTests.xctest')}</TestableReference></Testables></TestAction>
<LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES" debugServiceExtension="internal" allowLocationSimulation="YES"><BuildableProductRunnable runnableDebuggingMode="0">{ref('app','QalamFlow.app')}</BuildableProductRunnable></LaunchAction>
<ProfileAction buildConfiguration="Release" shouldUseLaunchSchemeArgsEnv="YES" savedToolIdentifier="" useCustomWorkingDirectory="NO" debugDocumentVersioning="YES"><BuildableProductRunnable runnableDebuggingMode="0">{ref('app','QalamFlow.app')}</BuildableProductRunnable></ProfileAction>
<AnalyzeAction buildConfiguration="Debug"/><ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>''',encoding='utf-8')
with (IOS/'QalamFlow'/'QalamFlow.entitlements').open('wb') as f:
    plistlib.dump({'com.apple.developer.default-data-protection':'NSFileProtectionComplete'},f)
assets=IOS/'QalamFlow'/'Assets.xcassets';(assets/'AppIcon.appiconset').mkdir(parents=True,exist_ok=True)
(assets/'Contents.json').write_text(json.dumps({'info':{'author':'xcode','version':1}}))
(assets/'AppIcon.appiconset'/'Contents.json').write_text(json.dumps({'images':[{'filename':'AppIcon.png','idiom':'universal','platform':'ios','size':'1024x1024'}],'info':{'author':'xcode','version':1}},indent=2))
print('Xcode project generated:',len(sources),'Swift app files,',len(tests),'test file')
