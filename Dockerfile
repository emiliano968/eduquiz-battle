FROM node:20
RUN curl https://install.meteor.com/ | sh
WORKDIR /app
COPY . .
RUN meteor build --directory /build --architecture os.linux.x86_64
WORKDIR /build/bundle/programs/server
RUN npm install
WORKDIR /build/bundle
CMD ["node", "main.js"]
