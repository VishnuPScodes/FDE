invoices = [900, 1200, 500, 1800, 700]
count = 0
for amount in invoices:
    if amount > 1000:
        count += 1
print(count)
