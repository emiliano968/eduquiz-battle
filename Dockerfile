FROM node:20
ENV METEOR_ALLOW_SUPERUSER=true
RUN curl https://install.meteor.com/ | sh
WORKDIR /app
COPY . .
RUN meteor npm install --allow-superuser
RUN meteor build --directory /build --architecture os.linux.x86_64 --allow-superuser
WORKDIR /build/bundle/programs/server
RUN npm install
WORKDIR /build/bundle
CMD ["node", "main.js"]
