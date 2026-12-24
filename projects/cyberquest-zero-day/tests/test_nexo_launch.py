import unittest
from unittest.mock import patch
import launch

class BrowserLaunchTests(unittest.TestCase):
    def test_ready_launch_opens_a_regular_browser_tab(self):
        with patch.object(launch.webbrowser,'open',return_value=True) as browser,patch.object(launch.subprocess,'Popen') as process:
            launch.open_window()
        browser.assert_called_once_with(launch.URL,new=2)
        process.assert_not_called()

    def test_existing_ready_python_service_is_reused_and_browser_still_opens(self):
        with patch.object(launch.importlib.util,'find_spec',return_value=object()),patch.object(launch,'ready',return_value=True),patch.object(launch,'open_window') as browser,patch.object(launch.subprocess,'Popen') as process:
            launch.main()
        browser.assert_called_once()
        process.assert_not_called()
