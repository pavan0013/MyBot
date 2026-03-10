import https from 'https';

const options = {
    hostname: 'api.audixa.ai',
    port: 443,
    path: '/v3/voices',
    method: 'GET',
    headers: {
        'x-api-key': 'adx_y51xTc0yL21TqZLOfdfl96J4m6GU6ZhA7zAfAfN_DYo'
    }
};

const req = https.request(options, res => {
    let data = '';
    res.on('data', d => {
        data += d;
    });
    res.on('end', () => {
        console.log(data);
    });
});

req.on('error', error => {
    console.error(error);
});

req.end();
