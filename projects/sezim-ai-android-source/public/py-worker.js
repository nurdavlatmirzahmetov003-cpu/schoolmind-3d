// Ayala Code Coach: Python-ды (Pyodide, WebAssembly) бөлек ағында іске қосады — бет қатып қалмайды,
// шексіз циклді негізгі бет worker-ді тоқтату арқылы үзеді.
/* global importScripts, loadPyodide */
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
let py = null
const ready = (async () => {
  try {
    importScripts(PYODIDE + 'pyodide.js')
    py = await loadPyodide({ indexURL: PYODIDE })
    postMessage({ type: 'ready' })
  } catch (e) {
    postMessage({ type: 'fail', error: String(e && e.message || e) })
  }
})()

const HARNESS = `
import sys, io, json, traceback, builtins
def __ayala_run():
    ns = {'__name__': '__main__'}
    buf = io.StringIO(); old = sys.stdout; sys.stdout = buf
    __in_lines = list(__stdin) if __stdin else []
    __in_idx = [0]
    def __ayala_input(prompt=''):
        if prompt:
            print(prompt, end='')
        i = __in_idx[0]
        __in_idx[0] = i + 1
        return __in_lines[i] if i < len(__in_lines) else ''
    ns['input'] = __ayala_input
    res = {'ok': True, 'stdout': '', 'error': None, 'etype': None, 'line': None, 'fail': None}
    try:
        exec(compile(__src, 'main.py', 'exec'), ns)
    except SyntaxError as e:
        res.update(ok=False, etype=type(e).__name__, error=str(e.msg), line=e.lineno)
    except BaseException as e:
        tb = traceback.extract_tb(e.__traceback__)
        ln = next((f.lineno for f in reversed(tb) if f.filename == 'main.py'), None)
        res.update(ok=False, etype=type(e).__name__, error=str(e), line=ln)
    finally:
        sys.stdout = old
    res['stdout'] = buf.getvalue()[:4000]
    if res['ok'] and __check:
        ns['out'] = res['stdout']
        ns['__src'] = __src
        buf2 = io.StringIO(); sys.stdout = buf2
        try:
            exec(__check, ns)
        except AssertionError as e:
            res.update(ok=False, fail=str(e) or 'Тест өтпеді')
        except BaseException as e:
            res.update(ok=False, etype=type(e).__name__, error=str(e), fail='Тексеру кезінде қате шықты')
        finally:
            sys.stdout = old
    return json.dumps(res, ensure_ascii=False)
__ayala_run()
`

// Терминал (REPL): айнымалылар командадан командаға сақталады; көп жолды блоктар (for, def, if) «...» арқылы жалғасады
const REPL = `
import sys, io, json, traceback, codeop
__repl_ns = {'__name__': '__main__'}
__repl_buf = []
def __ayala_repl(line, reset, load):
    global __repl_ns, __repl_buf
    if reset:
        __repl_ns = {'__name__': '__main__'}
        __repl_buf = []
    out = io.StringIO(); old, olde = sys.stdout, sys.stderr
    sys.stdout = out; sys.stderr = out
    res = {'more': False, 'out': '', 'err': None}
    try:
        if load is not None:
            exec(compile(load, 'main.py', 'exec'), __repl_ns)
        elif line is not None:
            __repl_buf.append(line)
            src = '\\n'.join(__repl_buf)
            try:
                code = codeop.compile_command(src, '<stdin>', 'single')
            except BaseException:
                __repl_buf = []
                raise
            if code is None:
                res['more'] = True
            else:
                __repl_buf = []
                exec(code, __repl_ns)
    except BaseException as e:
        __repl_buf = []
        res['err'] = ''.join(traceback.format_exception_only(type(e), e)).strip()
    finally:
        sys.stdout, sys.stderr = old, olde
    res['out'] = out.getvalue()[:6000]
    return json.dumps(res, ensure_ascii=False)
`
let replReady = false

onmessage = async (e) => {
  const { id, code, check, repl, stdin } = e.data || {}
  await ready
  if (!py) return postMessage({ id, ok: false, etype: 'LoadError', error: 'Python жүктелмеді' })
  if (repl) {
    try {
      if (!replReady) { py.runPython(REPL); replReady = true }
      py.globals.set('__rl', repl.line ?? null); py.globals.set('__rr', !!repl.reset); py.globals.set('__rload', repl.load ?? null)
      const out = py.runPython('__ayala_repl(__rl, __rr, __rload)')
      return postMessage({ id, ok: true, ...JSON.parse(out) })
    } catch (err) {
      return postMessage({ id, ok: false, err: String(err && err.message || err).slice(0, 400) })
    }
  }
  try {
    py.globals.set('__src', String(code || ''))
    py.globals.set('__check', String(check || ''))
    py.globals.set('__stdin', Array.isArray(stdin) ? stdin.map(String) : [])
    const out = py.runPython(HARNESS)
    postMessage({ id, ...JSON.parse(out) })
  } catch (err) {
    postMessage({ id, ok: false, etype: 'InternalError', error: String(err && err.message || err).slice(0, 400) })
  }
}
