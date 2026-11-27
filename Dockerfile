# LabPulse на своём сервере: docker build -t labpulse . && docker run -p 8080:80 labpulse
# Затем открыть http://localhost:8080/login.html
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html

EXPOSE 80
