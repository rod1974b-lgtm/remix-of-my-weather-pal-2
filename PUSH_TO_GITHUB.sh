#!/bin/bash
cd "/c/Users/LENOVO/Downloads/My Projects/My weather pal"
git init
git config user.email "rod1974b@gmail.com"
git config user.name "scott rodorigo"
git add .
git commit -m "Fixed version from audit fixes"
git remote add origin https://github.com/rod1974b-lgtm/remix-of-my-weather-pal-2.git
git push -u origin master