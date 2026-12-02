import pathlib
import py_compile
for directory in ('src', 'vendor/watch', 'scripts'):
    for source in pathlib.Path(directory).glob('*.py'):
        py_compile.compile(str(source), doraise=True)
print('Python syntax checks passed.')
