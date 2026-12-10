# Terminates with RecursionError under Python recursion limit
def recurse(n):
    return recurse(n + 1)
print(recurse(0))
