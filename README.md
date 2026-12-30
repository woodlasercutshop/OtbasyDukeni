# Магазин «Жасмин» на домашнем сервере

Магазин работает отдельно от других приложений: своя база `shop_jasmin`, своя программа `shop-jasmin`, свои фото и копии.

```
sudo curl -fsSL https://raw.githubusercontent.com/woodlasercutshop/OtbasyDukeni/home-server/jasmin.py -o /usr/local/bin/jasmin && sudo python3 /usr/local/bin/jasmin install
```

- `jasmin.py`: установка и команды.
- `jasmin/`: готовый сервер и устройство базы. Ноутбук берёт их отсюда каждые 30 минут.
- `src/`: исходный код сервера.

Страницы магазина ноутбук берёт из ветки `main`. Паролей, номеров и данных покупателей здесь нет.
